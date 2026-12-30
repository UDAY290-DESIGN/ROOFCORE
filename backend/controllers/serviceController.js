const Service = require("../models/Services");
const logSafeError = require("../utils/safeErrorLog");
const { parsePagination, MAX_PUBLIC_SERVICE_OFFSET } = require("../utils/pagination");

const listServices = async (req, res, { includeArchived = false } = {}) => {
  const pagination = parsePagination(req.query || {}, {
    defaultPageSize: 100,
    maxPageSize: 100,
    maxOffset: MAX_PUBLIC_SERVICE_OFFSET,
  });
  if (pagination.error) {
    return res.status(400).json({ success: false, message: pagination.error });
  }

  try {
    const { page, pageSize, offset } = pagination;
    const filter = includeArchived ? {} : { isArchived: { $ne: true } };
    const pageResults = await Service.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .skip(offset)
      .limit(pageSize + 1)
      .lean();
    const hasMore = pageResults.length > pageSize;
    const services = hasMore ? pageResults.slice(0, pageSize) : pageResults;

    res.set({
      "X-Current-Page": String(page),
      "X-Page-Size": String(pageSize),
      "X-Has-More": String(hasMore),
    });

    res.status(200).json({
      success: true,
      data: services
    });
  } catch (error) {
    logSafeError("Service listing", error);
    return res.status(500).json({
      success: false,
      message: "Services could not be loaded right now. Please try again later."
    });
  }
};

const getServices = (req, res) => listServices(req, res);

const getAdminServices = async (_req, res) => {
  try {
    const services = await Service.find().sort({ createdAt: 1, _id: 1 }).lean();
    return res.status(200).json({ success: true, data: services });
  } catch (error) {
    logSafeError("Admin service listing", error);
    return res.status(500).json({ success: false, message: "Services could not be loaded right now. Please try again later." });
  }
};

const setServiceArchived = (isArchived) => async (req, res) => {
  if (!/^[a-f\d]{24}$/iu.test(req.params.id)) {
    return res.status(400).json({ success: false, message: "Service ID is invalid." });
  }

  try {
    const service = await Service.findById(req.params.id).select("_id isArchived archivedAt");
    if (!service) return res.status(404).json({ success: false, message: "Service was not found." });

    if (isArchived) {
      const hasValidArchiveDate = service.archivedAt instanceof Date && Number.isFinite(service.archivedAt.getTime());
      if (service.isArchived !== true || !hasValidArchiveDate) {
        service.isArchived = true;
        service.archivedAt = new Date();
        await service.save();
      }
    } else if (service.isArchived !== false || service.archivedAt != null) {
      service.isArchived = false;
      service.archivedAt = null;
      await service.save();
    }
    return res.status(200).json({
      success: true,
      message: isArchived ? "Service archived successfully." : "Service restored successfully.",
    });
  } catch (error) {
    logSafeError(isArchived ? "Service archive" : "Service restore", error);
    return res.status(500).json({ success: false, message: "The service could not be updated right now. Please try again later." });
  }
};

const archiveService = setServiceArchived(true);
const restoreService = setServiceArchived(false);
// Create a new service
const createService = async (req, res) => {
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
    logSafeError("Service creation", error);
    return res.status(500).json({
      success: false,
      message: "The service could not be created right now. Please try again later."
    });
  }
};

module.exports = { getServices, getAdminServices, createService, archiveService, restoreService };
