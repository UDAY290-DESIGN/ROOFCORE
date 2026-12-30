const crypto = require("node:crypto");
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const Admin = require("../models/Admin");
const { verifyPasswordOrDummy } = require("../utils/password");
const { requireAdmin, requireCsrf, destroySession } = require("../middleware/requireAdmin");
const { SESSION_IDLE_MS } = require("../config/session");
const allowedOrigins = require("../config/origins");
const { sessionOptions } = require("../config/session");

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: Number.parseInt(process.env.LOGIN_RATE_WINDOW_MINUTES || "15", 10) * 60 * 1000,
  limit: Number.parseInt(process.env.LOGIN_RATE_MAX || "10", 10),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many login attempts. Try again later." },
});

router.post("/login", loginLimiter, async (req, res) => {
  const origin = req.get("origin");
  if (origin && !allowedOrigins.includes(origin)) {
    return res.status(403).json({ success: false, message: "Request could not be verified." });
  }
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" ||
      email.length > 254 || password.length < 1 || password.length > 1024 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim())) {
    return res.status(400).json({ success: false, message: "Enter a valid email and password." });
  }

  try {
    const admin = await Admin.findOne({ email: email.trim().toLowerCase() })
      .select("+passwordHash email role active");
    const passwordMatches = await verifyPasswordOrDummy(password, admin?.passwordHash);
    if (!admin || !admin.active || !passwordMatches) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect." });
    }

    const profile = { id: String(admin._id), email: admin.email, role: admin.role };
    const update = await Admin.updateOne(
      { _id: admin._id, active: true },
      { $set: { lastLoginAt: new Date() } },
    );
    if (update.matchedCount !== 1) {
      return res.status(401).json({ success: false, message: "Email or password is incorrect." });
    }
    req.session.regenerate((error) => {
      if (error) return res.status(500).json({ success: false, message: "Login could not be completed." });
      req.session.adminId = String(admin._id);
      req.session.createdAt = Date.now();
      req.session.csrfToken = crypto.randomBytes(32).toString("hex");
      req.session.cookie.maxAge = SESSION_IDLE_MS;
      req.session.save((saveError) => {
        if (saveError) return res.status(500).json({ success: false, message: "Login could not be completed." });
        return res.status(200).json({ success: true, data: { admin: profile, csrfToken: req.session.csrfToken } });
      });
    });
  } catch {
    return res.status(500).json({ success: false, message: "Login could not be completed." });
  }
});

router.get("/me", requireAdmin, (req, res) => {
  res.status(200).json({
    success: true,
    data: { admin: req.admin, csrfToken: req.session.csrfToken },
  });
});

router.post("/logout", requireAdmin, requireCsrf, async (req, res) => {
  const destroyed = await destroySession(req);
  if (!destroyed) return res.status(500).json({ success: false, message: "Logout could not be completed." });
  res.clearCookie(process.env.SESSION_COOKIE_NAME || "roofcore.sid", {
    httpOnly: true,
    secure: sessionOptions.cookie.secure,
    sameSite: sessionOptions.cookie.sameSite,
    path: "/",
  });
  res.status(200).json({ success: true, message: "Logged out." });
});

module.exports = router;
