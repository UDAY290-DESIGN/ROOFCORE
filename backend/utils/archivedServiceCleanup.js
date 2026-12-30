const ARCHIVED_SERVICE_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;
const ARCHIVED_SERVICE_CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

function createArchivedServiceCleanup({
  Service,
  now = () => new Date(),
  logger = console,
  intervalMs = ARCHIVED_SERVICE_CLEANUP_INTERVAL_MS,
  timers = { setInterval, clearInterval },
}) {
  let inFlight = null;
  let interval = null;

  const run = () => {
    if (inFlight) return inFlight;

    const execution = (async () => {
      try {
        const currentTime = now();
        if (!(currentTime instanceof Date) || !Number.isFinite(currentTime.getTime())) {
          throw new TypeError("Cleanup clock did not return a valid date.");
        }
        const cutoff = new Date(currentTime.getTime() - ARCHIVED_SERVICE_RETENTION_MS);
        const result = await Service.deleteMany({
          isArchived: true,
          archivedAt: { $type: "date", $lte: cutoff },
        });
        return result.deletedCount;
      } catch {
        logger.error("Archived service cleanup failed.");
        return null;
      }
    })();
    inFlight = execution;

    return execution.finally(() => {
      if (inFlight === execution) inFlight = null;
    });
  };

  const start = () => {
    if (interval !== null) return;
    void run();
    interval = timers.setInterval(() => { void run(); }, intervalMs);
    interval.unref?.();
  };

  const stop = () => {
    if (interval === null) return;
    timers.clearInterval(interval);
    interval = null;
  };

  return { run, start, stop };
}

module.exports = {
  ARCHIVED_SERVICE_RETENTION_MS,
  ARCHIVED_SERVICE_CLEANUP_INTERVAL_MS,
  createArchivedServiceCleanup,
};
