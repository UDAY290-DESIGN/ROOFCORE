const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  ARCHIVED_SERVICE_CLEANUP_INTERVAL_MS,
  ARCHIVED_SERVICE_RETENTION_MS,
  createArchivedServiceCleanup,
} = require("../utils/archivedServiceCleanup");

test("cleanup uses the exact seven-day MongoDB eligibility filter", async () => {
  const now = new Date("2026-08-20T12:00:00.000Z");
  let receivedFilter;
  const cleanup = createArchivedServiceCleanup({
    Service: { async deleteMany(filter) { receivedFilter = filter; return { deletedCount: 3 }; } },
    now: () => now,
  });

  assert.equal(await cleanup.run(), 3);
  assert.deepEqual(receivedFilter, {
    isArchived: true,
    archivedAt: { $type: "date", $lte: new Date(now.getTime() - ARCHIVED_SERVICE_RETENTION_MS) },
  });
});

test("cleanup database errors are handled without throwing or logging error details", async () => {
  const messages = [];
  const cleanup = createArchivedServiceCleanup({
    Service: { async deleteMany() { throw new Error("private database detail"); } },
    logger: { error(message) { messages.push(message); } },
  });

  assert.equal(await cleanup.run(), null);
  assert.deepEqual(messages, ["Archived service cleanup failed."]);
});

test("overlapping cleanup runs share one database execution", async () => {
  let release;
  let calls = 0;
  const cleanup = createArchivedServiceCleanup({
    Service: {
      deleteMany() {
        calls += 1;
        if (calls > 1) return Promise.resolve({ deletedCount: 1 });
        return new Promise((resolve) => { release = () => resolve({ deletedCount: 1 }); });
      },
    },
  });

  const first = cleanup.run();
  const second = cleanup.run();
  assert.equal(calls, 1);
  release();
  assert.deepEqual(await Promise.all([first, second]), [1, 1]);
  assert.equal(await cleanup.run(), 1);
  assert.equal(calls, 2);
});

test("scheduler runs immediately, repeats every 24 hours, and stops cleanly", async () => {
  let callback;
  let intervalDelay;
  let cleared = false;
  let calls = 0;
  const cleanup = createArchivedServiceCleanup({
    Service: { async deleteMany() { calls += 1; return { deletedCount: 0 }; } },
    timers: {
      setInterval(fn, delay) { callback = fn; intervalDelay = delay; return 42; },
      clearInterval(id) { assert.equal(id, 42); cleared = true; },
    },
  });

  cleanup.start();
  cleanup.start();
  assert.equal(calls, 1);
  assert.equal(intervalDelay, ARCHIVED_SERVICE_CLEANUP_INTERVAL_MS);
  await new Promise((resolve) => setImmediate(resolve));
  callback();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls, 2);
  cleanup.stop();
  cleanup.stop();
  assert.equal(cleared, true);
});
