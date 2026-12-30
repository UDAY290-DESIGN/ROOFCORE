
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const router = express.Router();
const { requireAdmin } = require("../middleware/requireAdmin");

const {
  createQuote,
  getQuotes
} = require("../controllers/QuoteController");

// Default MemoryStore is per process, resets on restart, and is not shared across instances.
const quoteSubmissionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many quote requests from this network. Please wait before trying again.",
  },
});

// Submit a quote
router.post("/", quoteSubmissionLimiter, createQuote);

// Get all quotes
router.get("/", requireAdmin, getQuotes);

module.exports = router;
