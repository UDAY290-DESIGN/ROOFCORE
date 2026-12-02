
const Quote = require("../models/Quote");

// Submit a new quote
const createQuote = async (req, res) => {
  try {
    const { name, email, phone, service, description } = req.body;

    const quote = await Quote.create({
      name,
      email,
      phone,
      service,
      description
    });

    res.status(201).json({
      success: true,
      message: "Quote submitted successfully!",
      data: quote
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// Get all submitted quotes
const getQuotes = async (req, res) => {
  try {
    const quotes = await Quote.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      data: quotes
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = { createQuote, getQuotes };
