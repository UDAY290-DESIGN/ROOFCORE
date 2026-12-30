function parseTrustedProxies(value) {
  if (value === undefined || value.trim() === "") return false;

  const addresses = value.split(",").map((entry) => entry.trim());
  if (addresses.some((entry) => !entry || entry === "*")) {
    throw new Error("TRUSTED_PROXY_ADDRESSES must contain explicit proxy addresses or CIDRs.");
  }
  return addresses;
}

module.exports = { parseTrustedProxies };
