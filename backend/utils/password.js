const argon2 = require("argon2");
const crypto = require("node:crypto");

const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 128;

// One process-local Argon2id hash gives missing-account attempts the same
// password-verification work as stored accounts. The random input is never used
// as a login password and is not exposed.
const dummyPasswordHash = argon2.hash(crypto.randomBytes(32), { type: argon2.argon2id });

const getPasswordLength = (password) => Array.from(password).length;

const validatePassword = (password) => {
  if (typeof password !== "string") {
    throw new TypeError("Password must be a string.");
  }

  const length = getPasswordLength(password);
  if (length < PASSWORD_MIN_LENGTH || length > PASSWORD_MAX_LENGTH) {
    throw new RangeError(
      `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`,
    );
  }
};

const hashPassword = async (password) => {
  validatePassword(password);
  return argon2.hash(password, { type: argon2.argon2id });
};

const verifyPassword = async (password, passwordHash) => {
  if (typeof password !== "string" || typeof passwordHash !== "string") {
    return false;
  }

  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
};

const verifyPasswordOrDummy = async (password, passwordHash) => {
  if (typeof passwordHash === "string") return verifyPassword(password, passwordHash);
  return verifyPassword(password, await dummyPasswordHash);
};

module.exports = {
  PASSWORD_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  hashPassword,
  verifyPassword,
  verifyPasswordOrDummy,
};
