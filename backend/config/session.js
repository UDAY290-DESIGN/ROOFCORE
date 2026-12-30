const IDLE_MINUTES = Number.parseInt(process.env.SESSION_IDLE_MINUTES || "30", 10);
const MAX_HOURS = Number.parseInt(process.env.SESSION_MAX_HOURS || "12", 10);
const sameSite = (process.env.SESSION_COOKIE_SAME_SITE || "lax").toLowerCase();
const crypto = require("node:crypto");
const secureValue = process.env.SESSION_COOKIE_SECURE?.toLowerCase();
if (secureValue !== undefined && !["true", "false"].includes(secureValue)) {
  throw new Error("SESSION_COOKIE_SECURE must be true or false.");
}
if (process.env.NODE_ENV === "production" && secureValue === "false") {
  throw new Error("SESSION_COOKIE_SECURE cannot be false in production.");
}
const secure = process.env.NODE_ENV === "production" || secureValue === "true";

if (!Number.isInteger(IDLE_MINUTES) || IDLE_MINUTES < 1 || IDLE_MINUTES > 1440) {
  throw new Error("SESSION_IDLE_MINUTES must be between 1 and 1440.");
}
if (!Number.isInteger(MAX_HOURS) || MAX_HOURS < 1 || MAX_HOURS > 168) {
  throw new Error("SESSION_MAX_HOURS must be between 1 and 168.");
}
if (!["strict", "lax", "none"].includes(sameSite)) {
  throw new Error("SESSION_COOKIE_SAME_SITE must be strict, lax, or none.");
}
if (sameSite === "none" && !secure) {
  throw new Error("SameSite=None requires SESSION_COOKIE_SECURE=true.");
}

const SESSION_IDLE_MS = IDLE_MINUTES * 60 * 1000;
const SESSION_MAX_AGE_MS = MAX_HOURS * 60 * 60 * 1000;

const sessionOptions = {
  name: process.env.SESSION_COOKIE_NAME || "roofcore.sid",
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex"),
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure,
    sameSite,
    maxAge: SESSION_IDLE_MS,
    path: "/",
  },
};

module.exports = { sessionOptions, SESSION_IDLE_MS, SESSION_MAX_AGE_MS };
