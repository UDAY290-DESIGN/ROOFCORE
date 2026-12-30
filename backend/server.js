
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const helmet = require("helmet");
const { MongoStore } = require("connect-mongo");
const connectDB = require("./config/db");
const { closeDB } = require("./config/db");
const { createGracefulShutdown } = require("./utils/gracefulShutdown");
const Service = require("./models/Services");
const { createArchivedServiceCleanup } = require("./utils/archivedServiceCleanup");
const serviceRoutes = require("./routes/serviceRoutes");
const quoteRoutes = require("./routes/QuoteRoutes");
const authRoutes = require("./routes/authRoutes");
const { sessionOptions, SESSION_IDLE_MS, SESSION_MAX_AGE_MS } = require("./config/session");
const allowedOrigins = require("./config/origins");
const { parseTrustedProxies } = require("./config/proxyTrust");


const app = express();
app.disable("x-powered-by");
app.set("trust proxy", parseTrustedProxies(process.env.TRUSTED_PROXY_ADDRESSES));

app.use(helmet({
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  frameguard: { action: "deny" },
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'none'"],
      baseUri: ["'none'"],
      frameAncestors: ["'none'"],
      formAction: ["'none'"],
      objectSrc: ["'none'"],
    },
  },
  strictTransportSecurity: false,
}));
app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production" && req.secure) {
    res.setHeader("Strict-Transport-Security", "max-age=15552000");
  }
  next();
});

const PORT = process.env.PORT || 5000;

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    const error = new Error("Origin is not allowed.");
    error.status = 403;
    return callback(error);
  },
  credentials: true,
  exposedHeaders: ["X-Current-Page", "X-Page-Size", "X-Has-More"],
}));

app.use(express.json({ limit: "32kb" }));
const sessionStore = MongoStore.create({
  mongoUrl: process.env.MONGO_URI,
  collectionName: process.env.SESSION_COLLECTION || "sessions",
  ttl: Math.ceil(SESSION_IDLE_MS / 1000),
  autoRemove: "native",
});
app.use(session({
  ...sessionOptions,
  store: sessionStore,
}));
app.use((req, res, next) => {
  if (!req.session?.adminId) return next();
  const createdAt = req.session.createdAt;
  const remaining = SESSION_MAX_AGE_MS - (Date.now() - createdAt);
  if (!Number.isFinite(createdAt) || remaining <= 0) {
    return req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie(sessionOptions.name, {
        httpOnly: true,
        secure: sessionOptions.cookie.secure,
        sameSite: sessionOptions.cookie.sameSite,
        path: sessionOptions.cookie.path,
      });
      next();
    });
  }
  req.session.cookie.maxAge = Math.min(SESSION_IDLE_MS, remaining);
  return next();
});

app.use("/api/auth", authRoutes);
// Service routes
app.use("/api/services", serviceRoutes);
app.use("/api/quotes", quoteRoutes);


// Test route
app.get("/", (req, res) => {
  res.send("ROOFCORE Backend is running!");
});

app.use((error, _req, res, _next) => {
  if (error) return res.status(error.status || 500).json({ success: false, message: "Request could not be completed." });
});
const startServer = async () => {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must contain at least 32 characters.");
  }
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required.");
  await connectDB();
  const archivedServiceCleanup = createArchivedServiceCleanup({ Service });
  archivedServiceCleanup.start();
  const server = app.listen(PORT, "0.0.0.0", () => console.log(`ROOFCORE server running on port ${PORT}`));
  const shutdown = createGracefulShutdown({
    server,
    sessionStore,
    closeDatabase: closeDB,
    stopBackgroundTasks: archivedServiceCleanup.stop,
  });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
  return server;
};

if (require.main === module) {
  startServer().catch(() => {
    console.error("ROOFCORE server could not start. Check server configuration.");
    process.exitCode = 1;
  });
}

module.exports = { app, startServer, allowedOrigins, sessionStore };
