const logSafeError = (operation, error) => {
  const details = {
    errorType: error instanceof Error ? error.name : "UnknownError",
  };
  if (typeof error?.code === "number" || typeof error?.code === "string") {
    details.errorCode = error.code;
  }
  console.error(`${operation} failed.`, details);
};

module.exports = logSafeError;
