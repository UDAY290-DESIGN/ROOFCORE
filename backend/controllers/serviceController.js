const Service = require("../models/Services");

// Get all services
const getServices = async (req, res) => {
  try {
    const services = await Service.find();

    res.status(200).json({
      success: true,
      data: services
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};
// Create a new service
const createService = async (req, res) => {
  console.log("Received request body:", req.body);
  try {
    const { title, description, category, features } = req.body;

    const service = await Service.create({
      title,
      description,
      category,
      features: Array.isArray(features) ? features : []
    });

    res.status(201).json({
      success: true,
      data: service
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = { getServices,createService };