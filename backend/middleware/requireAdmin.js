const crypto = require("node:crypto");
const Admin = require("../models/Admin");
const { SESSION_IDLE_MS, SESSION_MAX_AGE_MS } = require("../config/session");

const destroySession = (req) => new Promise((resolve) => {
  if (!req.session) return resolve();
  req.session.destroy((error) => {
    if (error) return resolve(false);
    return resolve(true);
  });
});

const requireAdmin = async (req, res, next) => {
  try {
    const adminId = req.session?.adminId;
    const createdAt = req.session?.createdAt;
    if (!adminId || !Number.isFinite(createdAt)) {
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    const remaining = SESSION_MAX_AGE_MS - (Date.now() - createdAt);
    if (remaining <= 0) {
      const destroyed = await destroySession(req);
      if (!destroyed) return res.status(500).json({ success: false, message: "Request could not be completed." });
      return res.status(401).json({ success: false, message: "Session expired." });
    }

    const admin = await Admin.findById(adminId).select("email role active").lean();
    if (!admin || !admin.active) {
      const destroyed = await destroySession(req);
      if (!destroyed) return res.status(500).json({ success: false, message: "Request could not be completed." });
      return res.status(401).json({ success: false, message: "Authentication required." });
    }
    if (admin.role !== "admin") {
      return res.status(403).json({ success: false, message: "Administrator permission required." });
    }

    req.admin = { id: String(admin._id), email: admin.email, role: admin.role };
    req.session.cookie.maxAge = Math.min(SESSION_IDLE_MS, remaining);
    return next();
  } catch {
    return res.status(500).json({ success: false, message: "Request could not be completed." });
  }
};

const requireCsrf = (req, res, next) => {
  const expected = req.session?.csrfToken;
  const supplied = req.get("x-csrf-token");
  if (typeof expected !== "string" || typeof supplied !== "string") {
    return res.status(403).json({ success: false, message: "Request could not be verified." });
  }
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)) {
    return res.status(403).json({ success: false, message: "Request could not be verified." });
  }
  return next();
};

module.exports = { requireAdmin, requireCsrf, destroySession };
