const express = require("express");
const router = express.Router();

const { getServices,createService } = require("../controllers/serviceController");

// GET all services
router.get("/", getServices);
router.post("/", createService);

module.exports = router;
