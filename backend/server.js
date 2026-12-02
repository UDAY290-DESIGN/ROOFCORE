
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db")
const serviceRoutes = require("./routes/serviceRoutes");
const quoteRoutes = require("./routes/QuoteRoutes");


const app = express();

const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: "http://localhost:3000"
}));

app.use(express.json());
// Service routes
app.use("/api/services", serviceRoutes);
app.use("/api/quotes", quoteRoutes);


// Test route
app.get("/", (req, res) => {
  res.send("ROOFCORE Backend is running!");
});
const startServer = async () => {
  await connectDB();
}

// Start server
app.listen(PORT, "0.0.0.0", () => {
  console.log(`ROOFCORE server running on port ${PORT}`);
});
startServer();
