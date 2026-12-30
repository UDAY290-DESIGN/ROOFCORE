const path = require("node:path");
const readline = require("node:readline");
const mongoose = require("mongoose");

require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const Admin = require("../models/Admin");
const { hashPassword, PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } = require("../utils/password");

let promptInput = null;
let promptHandler = null;
let stopping = false;

class ProvisioningError extends Error {}

const restorePrompt = () => {
  if (promptInput && promptHandler) {
    promptInput.removeListener("keypress", promptHandler);
  }
  if (promptInput?.isTTY) {
    promptInput.setRawMode(false);
  }
  promptInput = null;
  promptHandler = null;
};

const prompt = (label, { masked = false } = {}) => {
  const input = process.stdin;
  if (!input.isTTY || (masked && typeof input.setRawMode !== "function")) {
    return Promise.reject(new Error("Run this command in an interactive terminal."));
  }

  if (!masked) {
    return new Promise((resolve, reject) => {
      const interface_ = readline.createInterface({ input, output: process.stdout });
      interface_.once("SIGINT", () => {
        interface_.close();
        reject(new Error("Provisioning cancelled."));
      });
      interface_.question(label, (answer) => {
        interface_.close();
        resolve(answer);
      });
    });
  }

  return new Promise((resolve, reject) => {
    promptInput = input;
    readline.emitKeypressEvents(input);
    if (masked) input.setRawMode(true);
    input.resume();
    process.stdout.write(label);

    let value = "";
    let settled = false;
    const finish = (error) => {
      if (settled) return;
      settled = true;
      restorePrompt();
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    promptHandler = (keyText, key = {}) => {
      if (key.ctrl && key.name === "c") {
        finish(new Error("Provisioning cancelled."));
      } else if (key.ctrl && key.name === "d") {
        finish(new Error("Input closed."));
      } else if (key.name === "return" || key.name === "enter") {
        finish();
      } else if (key.name === "backspace") {
        if (value.length > 0) {
          const previous = Array.from(value);
          previous.pop();
          value = previous.join("");
          if (masked) process.stdout.write("\b \b");
        }
      } else if (!key.ctrl && !key.meta && keyText && !/[\r\n\u0000-\u001f\u007f]/u.test(keyText)) {
        value += keyText;
        process.stdout.write("*");
      }
    };

    input.on("keypress", promptHandler);
  });
};

const normalizeEmail = (email) => email.trim().toLowerCase();

const validEmail = (email) =>
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);

const provisionAdmin = async (email, password) => {
  const normalizedEmail = normalizeEmail(email);
  if (!validEmail(normalizedEmail)) {
    throw new ProvisioningError("Enter a valid email address (maximum 254 characters).");
  }

  const existingAdmin = await Admin.findOne({ email: normalizedEmail }).select("active").lean();
  if (existingAdmin) {
    if (!existingAdmin.active) {
      throw new ProvisioningError("An inactive admin already uses this email. It was not reactivated.");
    }
    throw new ProvisioningError("An admin with this email already exists.");
  }

  const passwordHash = await hashPassword(password);
  try {
    return await Admin.create({ email: normalizedEmail, passwordHash, role: "admin", active: true });
  } catch (error) {
    if (error?.code === 11000) {
      throw new ProvisioningError("An admin with this email already exists. No account was changed.");
    }
    throw error;
  }
};

const closeDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

const handleSignal = async (signal) => {
  if (stopping) return;
  stopping = true;
  restorePrompt();
  process.stderr.write(`\nReceived ${signal}; closing the database connection.\n`);
  try {
    await closeDatabase();
  } catch {
    process.stderr.write("Database connection cleanup did not complete cleanly.\n");
  } finally {
    process.exit(130);
  }
};

process.once("SIGINT", () => void handleSignal("SIGINT"));
process.once("SIGTERM", () => void handleSignal("SIGTERM"));

const createAdmin = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new ProvisioningError("MONGO_URI must be configured in the backend environment.");
  }

  const enteredEmail = await prompt("Admin email: ");
  const email = normalizeEmail(enteredEmail);
  if (!validEmail(email)) {
    throw new ProvisioningError("Enter a valid email address (maximum 254 characters).");
  }

  await mongoose.connect(mongoUri);
  await Admin.init();

  const password = await prompt(
    `Password (${PASSWORD_MIN_LENGTH}-${PASSWORD_MAX_LENGTH} characters): `,
    { masked: true },
  );
  const confirmation = await prompt("Confirm password: ", { masked: true });

  if (password !== confirmation) {
    throw new ProvisioningError("Passwords do not match.");
  }

  await provisionAdmin(email, password);
  process.stdout.write("Admin account created successfully.\n");
};

const run = () =>
  createAdmin()
    .catch((error) => {
      if (error instanceof ProvisioningError || error instanceof RangeError) {
        process.stderr.write(`${error.message}\n`);
      } else {
        process.stderr.write("Admin provisioning failed. Check the database connection and configuration.\n");
      }
      process.exitCode = 1;
    })
    .finally(async () => {
      restorePrompt();
      try {
        await closeDatabase();
      } catch {
        process.stderr.write("Database connection cleanup failed.\n");
        process.exitCode = 1;
      }
    });

if (require.main === module) {
  process.once("SIGINT", () => void handleSignal("SIGINT"));
  process.once("SIGTERM", () => void handleSignal("SIGTERM"));
  void run();
}

module.exports = { normalizeEmail, validEmail, provisionAdmin };
