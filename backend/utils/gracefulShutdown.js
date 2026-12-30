const closeHttpServer = (server, timeoutMs) => new Promise((resolve, reject) => {
  if (!server || !server.listening) return resolve();

  const timeout = setTimeout(() => {
    // Finish the bounded drain period by closing remaining keep-alive sockets.
    server.closeAllConnections?.();
  }, timeoutMs);
  timeout.unref?.();
  server.close((error) => {
    clearTimeout(timeout);
    if (error) reject(error);
    else resolve();
  });
});

function createGracefulShutdown({ server, sessionStore, closeDatabase, stopBackgroundTasks, timeoutMs = 10000, logger = console }) {
  let shutdownPromise;

  return () => {
    if (shutdownPromise) return shutdownPromise;
    shutdownPromise = (async () => {
      const errors = [];
      try { stopBackgroundTasks?.(); } catch (error) { errors.push(error); }
      try { await closeHttpServer(server, timeoutMs); } catch (error) { errors.push(error); }
      try { await sessionStore?.close(); } catch (error) { errors.push(error); }
      try { await closeDatabase?.(); } catch (error) { errors.push(error); }
      if (errors.length) {
        logger.error("ROOFCORE shutdown completed with cleanup errors.");
        return false;
      }
      return true;
    })();
    return shutdownPromise;
  };
}

module.exports = { createGracefulShutdown };
