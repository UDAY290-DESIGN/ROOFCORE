const express = require("express");
const router = express.Router();
const { requireAdmin, requireCsrf } = require("../middleware/requireAdmin");

const { getServices, getAdminServices, createService, archiveService, restoreService } = require("../controllers/serviceController");

// GET all services
router.get("/", getServices);
router.get("/admin", requireAdmin, getAdminServices);
router.post("/", requireAdmin, requireCsrf, createService);
router.patch("/:id/archive", requireAdmin, requireCsrf, archiveService);
router.patch("/:id/restore", requireAdmin, requireCsrf, restoreService);

module.exports = router;
