
const Quote = require("../models/Quote");
const logSafeError = require("../utils/safeErrorLog");
const { parsePagination } = require("../utils/pagination");

const QUOTE_FIELDS = ["name", "email", "phone", "service", "description"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const PHONE_PATTERN = /^\+?[0-9][0-9().\s-]*[0-9]$/u;
const NAME_MAX_LENGTH = 120;
const EMAIL_MAX_LENGTH = 254;
const PHONE_MAX_LENGTH = 32;
const SERVICE_MAX_LENGTH = 120;
const DESCRIPTION_MAX_LENGTH = 5000;

const hasDisallowedControls = (value, { multiline = false } = {}) =>
  multiline
    ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)
    : /[\u0000-\u001f\u007f]/u.test(value);

const validateQuoteInput = (input) => {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "The request body must be a JSON object." };
  }

  const unexpectedFields = Object.keys(input).filter((field) => !QUOTE_FIELDS.includes(field));
  if (unexpectedFields.length > 0) {
    return { error: "Unexpected fields are not allowed." };
  }

  const data = {};
  for (const field of QUOTE_FIELDS) {
    const label = field[0].toUpperCase() + field.slice(1);
    if (typeof input[field] !== "string") {
      return { error: `${label} must be provided as text.` };
    }
    data[field] = input[field].trim();
    if (!data[field]) return { error: `${label} is required.` };
  }

  if (data.name.length > NAME_MAX_LENGTH || hasDisallowedControls(data.name)) {
    return { error: `Name must be ${NAME_MAX_LENGTH} characters or fewer and contain no control characters.` };
  }
  if (data.email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(data.email)) {
    return { error: "Enter a valid email address (maximum 254 characters)." };
  }
  const phoneDigits = data.phone.replace(/\D/gu, "");
  if (
    data.phone.length > PHONE_MAX_LENGTH ||
    !PHONE_PATTERN.test(data.phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    return { error: "Enter a valid phone number with 7 to 15 digits." };
  }
  if (data.service.length > SERVICE_MAX_LENGTH || hasDisallowedControls(data.service)) {
    return { error: `Service must be ${SERVICE_MAX_LENGTH} characters or fewer.` };
  }
  if (
    data.description.length > DESCRIPTION_MAX_LENGTH ||
    hasDisallowedControls(data.description, { multiline: true })
  ) {
    return { error: `Project details must be ${DESCRIPTION_MAX_LENGTH} characters or fewer.` };
  }

  return { data };
};

// Submit a new quote
const createQuote = async (req, res) => {
  const validation = validateQuoteInput(req.body);
  if (validation.error) {
    return res.status(400).json({ success: false, message: validation.error });
  }

  try {
    await Quote.create(validation.data);

    res.status(201).json({
      success: true,
      message: "Quote submitted successfully!"
    });

  } catch (error) {
    logSafeError("Quote submission", error);
    return res.status(500).json({
      success: false,
      message: "Your quote request could not be submitted right now. Please try again later."
    });
  }
};

// Get all submitted quotes
const getQuotes = async (req, res) => {
  const pagination = parsePagination(req.query || {});
  if (pagination.error) {
    return res.status(400).json({ success: false, message: pagination.error });
  }

  try {
    const { page, pageSize } = pagination;
    const totalRecords = await Quote.countDocuments();
    const totalPages = Math.ceil(totalRecords / pageSize);
    const quotes = page > totalPages
      ? []
      : await Quote.find()
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean();

    res.status(200).json({
      success: true,
      data: {
        quotes,
        pagination: { page, pageSize, totalRecords, totalPages },
      },
    });

  } catch (error) {
    logSafeError("Quote listing", error);
    return res.status(500).json({
      success: false,
      message: "Quote requests could not be loaded right now. Please try again later."
    });
  }
};

module.exports = { createQuote, getQuotes, validateQuoteInput };
