
const express = require("express");
const router = express.Router();

const {
  createQuote,
  getQuotes
} = require("../controllers/QuoteController");

// Submit a quote
router.post("/", createQuote);

// Get all quotes
router.get("/", getQuotes);

module.exports = router;
