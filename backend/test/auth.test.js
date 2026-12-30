const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

process.env.MONGO_URI ||= "mongodb://127.0.0.1:27017/roofcore_phase2b_test";
process.env.SESSION_SECRET ||= crypto.randomBytes(32).toString("hex");
process.env.FRONTEND_ORIGINS ||= "http://localhost:3000";
process.env.SESSION_COOKIE_SECURE ||= "false";
process.env.LOGIN_RATE_MAX ||= "10";

const mongoose = require("mongoose");
const Admin = require("../models/Admin");
const Quote = require("../models/Quote");
const Service = require("../models/Services");
const quoteController = require("../controllers/QuoteController");
const serviceController = require("../controllers/serviceController");
const { hashPassword } = require("../utils/password");
const { app, sessionStore } = require("../server");
const { parseTrustedProxies } = require("../config/proxyTrust");
const { createGracefulShutdown } = require("../utils/gracefulShutdown");
const { MAX_PUBLIC_SERVICE_OFFSET } = require("../utils/pagination");
const { ARCHIVED_SERVICE_RETENTION_MS, createArchivedServiceCleanup } = require("../utils/archivedServiceCleanup");

const password = "Test-Phase2B-Admin-Password-847!";
const email = `phase2b-${crypto.randomUUID()}@example.test`;
const inactiveEmail = `inactive-${crypto.randomUUID()}@example.test`;
const validQuote = {
  name: "Test User",
  email,
  phone: "+1 (555) 123-4567",
  service: "Test service",
  description: "Phase 3A test request",
};
let server;
let baseUrl;
let activeAdmin;
let inactiveAdmin;

const login = (userEmail = email, userPassword = password) => fetch(`${baseUrl}/api/auth/login`, {
  method: "POST",
  headers: { "content-type": "application/json", origin: "http://localhost:3000" },
  body: JSON.stringify({ email: userEmail, password: userPassword, role: "owner" }),
});

const cookieFrom = (response) => {
  const raw = response.headers.get("set-cookie");
  assert.ok(raw, "session cookie should be set");
  return raw.split(";")[0];
};

const postQuote = (body) => fetch(`${baseUrl}/api/quotes`, {
  method: "POST",
  headers: { "content-type": "application/json", origin: "http://localhost:3000" },
  body: JSON.stringify(body),
});

const mockResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

before(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Admin.deleteMany({ email: { $in: [email, inactiveEmail] } });
  const passwordHash = await hashPassword(password);
  activeAdmin = await Admin.create({ email, passwordHash, role: "admin", active: true });
  inactiveAdmin = await Admin.create({ email: inactiveEmail, passwordHash, role: "admin", active: false });
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await sessionStore.close();
  await Admin.deleteMany({ _id: { $in: [activeAdmin?._id, inactiveAdmin?._id].filter(Boolean) } });
  await Quote.deleteMany({ email });
  await Service.deleteMany({ title: "Phase 2B test service" });
  await mongoose.disconnect();
});

test("login rejects invalid passwords and inactive admins generically", async () => {
  const wrong = await login(email, "Wrong-password-000!");
  const missing = await login(`missing-${crypto.randomUUID()}@example.test`, "Wrong-password-000!");
  const inactive = await login(inactiveEmail, password);
  assert.equal(wrong.status, 401);
  assert.equal(missing.status, 401);
  assert.equal(inactive.status, 401);
  const wrongBody = await wrong.json();
  assert.deepEqual(await missing.json(), wrongBody);
  assert.deepEqual(await inactive.json(), wrongBody);
});

test("login persists a regenerated session, /me returns safe profile, logout destroys it", async () => {
  const response = await login();
  assert.equal(response.status, 200);
  const cookie = cookieFrom(response);
  const setCookie = response.headers.get("set-cookie") || "";
  assert.ok(/HttpOnly/i.test(setCookie), "session cookie should be HttpOnly");
  assert.ok(!/Secure/i.test(setCookie), "local test cookie should not require Secure");
  assert.ok(/SameSite=Lax/i.test(setCookie), "session cookie should use SameSite=Lax");
  const body = await response.json();
  assert.equal(body.data.admin.id, String(activeAdmin._id));
  assert.equal(body.data.admin.role, "admin");
  assert.equal("passwordHash" in body.data.admin, false);

  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).data.admin.email, email);

  const csrfRejected = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: "{}",
  });
  assert.equal(csrfRejected.status, 403);

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json", "x-csrf-token": body.data.csrfToken },
    body: "{}",
  });
  assert.equal(logout.status, 200);
  const afterLogout = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(afterLogout.status, 401);
});

test("expired sessions and inactive accounts are rejected", async () => {
  const response = await login();
  const cookie = cookieFrom(response);
  const sessionId = decodeURIComponent(cookie.split("=")[1]).slice(2).split(".")[0];
  const sessions = mongoose.connection.collection("sessions");
  const stored = await sessions.findOne({ _id: sessionId });
  assert.ok(stored, "MongoDB session should be persisted");
  const sessionData = JSON.parse(stored.session);
  sessionData.createdAt = Date.now() - 13 * 60 * 60 * 1000;
  await sessions.updateOne({ _id: sessionId }, { $set: { session: JSON.stringify(sessionData) } });
  const expired = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(expired.status, 401, `expired session status was ${expired.status}`);

  const activeLogin = await login();
  const activeCookie = cookieFrom(activeLogin);
  await Admin.updateOne({ _id: activeAdmin._id }, { $set: { active: false } });
  const inactiveMe = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: activeCookie } });
  assert.equal(inactiveMe.status, 401, `inactive account status was ${inactiveMe.status}`);
  await Admin.updateOne({ _id: activeAdmin._id }, { $set: { active: true } });
});

test("public services and quote submission work; sensitive APIs require admin authorization and CSRF", async () => {
  const badOrigin = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://not-allowed.example" },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(badOrigin.status, 403);
  assert.equal(badOrigin.headers.get("access-control-allow-origin"), null);

  const service = await Service.create({ title: "Phase 2B test service", description: "Test", category: "Test" });
  const servicesResponse = await fetch(`${baseUrl}/api/services`);
  assert.equal(servicesResponse.status, 200);
  assert.ok((await servicesResponse.json()).data.some((item) => item._id === String(service._id)));

  const anonymousQuotes = await fetch(`${baseUrl}/api/quotes`);
  const anonymousServiceCreate = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Denied", description: "Denied", category: "Test" }),
  });
  assert.equal(anonymousQuotes.status, 401);
  assert.equal(anonymousServiceCreate.status, 401);

  const quoteResponse = await fetch(`${baseUrl}/api/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000" },
    body: JSON.stringify(validQuote),
  });
  assert.equal(quoteResponse.status, 201);
  const publicQuoteResult = await quoteResponse.json();
  assert.equal(publicQuoteResult.success, true);
  assert.equal("data" in publicQuoteResult, false);

  const adminLogin = await login();
  const adminCookie = cookieFrom(adminLogin);
  const adminBody = await adminLogin.json();
  const adminQuotes = await fetch(`${baseUrl}/api/quotes`, { headers: { cookie: adminCookie } });
  assert.equal(adminQuotes.status, 200);
  assert.ok((await adminQuotes.json()).data.quotes.some((item) => item.email === email));

  const missingCsrf = await fetch(`${baseUrl}/api/services`, {
    method: "POST",
    headers: { cookie: adminCookie, "content-type": "application/json" },
    body: JSON.stringify({ title: "Denied", description: "Denied", category: "Test" }),
  });
  assert.equal(missingCsrf.status, 403);

  const serviceLogs = [];
  const originalConsoleLog = console.log;
  console.log = (...args) => serviceLogs.push(args);
  let adminServiceCreate;
  try {
    adminServiceCreate = await fetch(`${baseUrl}/api/services`, {
      method: "POST",
      headers: {
        cookie: adminCookie,
        "content-type": "application/json",
        "x-csrf-token": adminBody.data.csrfToken,
      },
      body: JSON.stringify({ title: "Phase 2C admin service", description: "Created by admin", category: "Test" }),
    });
  } finally {
    console.log = originalConsoleLog;
  }
  assert.equal(adminServiceCreate.status, 201);
  assert.equal(serviceLogs.length, 0, "service creation should not log request data");
  await Service.deleteMany({ title: "Phase 2C admin service" });
});

test("authenticated quote listing paginates with defaults, maximum, stable newest-first order, and empty pages", async () => {
  assert.ok(Quote.schema.indexes().some(([keys]) => keys.createdAt === -1 && keys._id === -1));
  const marker = `pagination-${crypto.randomUUID()}`;
  const baseline = await Quote.countDocuments();
  const inserted = await Quote.insertMany(Array.from({ length: 105 }, (_, index) => ({
    name: `${marker}-${index}`,
    email: `${marker}-${index}@example.test`,
    phone: "+1 555 123 4567",
    service: "Pagination test",
    description: "Pagination test quote",
    createdAt: new Date(Date.now() + index * 1000),
  })));

  try {
    const anonymous = await fetch(`${baseUrl}/api/quotes?page=1&pageSize=20`);
    assert.equal(anonymous.status, 401);

    const adminLogin = await login();
    const cookie = cookieFrom(adminLogin);
    const defaults = await fetch(`${baseUrl}/api/quotes`, { headers: { cookie } });
    assert.equal(defaults.status, 200);
    const defaultBody = await defaults.json();
    assert.equal(defaultBody.data.pagination.page, 1);
    assert.equal(defaultBody.data.pagination.pageSize, 20);
    assert.equal(defaultBody.data.pagination.totalRecords, baseline + 105);
    assert.equal(defaultBody.data.pagination.totalPages, Math.ceil((baseline + 105) / 20));
    assert.equal(defaultBody.data.quotes.length, 20);
    assert.equal(defaultBody.data.quotes[0].name, `${marker}-104`);
    assert.equal(defaultBody.data.quotes[19].name, `${marker}-85`);

    const maximum = await fetch(`${baseUrl}/api/quotes?page=1&pageSize=100`, { headers: { cookie } });
    const maximumBody = await maximum.json();
    assert.equal(maximum.status, 200);
    assert.equal(maximumBody.data.pagination.pageSize, 100);
    assert.equal(maximumBody.data.quotes.length, 100);

    for (const query of ["page=0", "page=invalid", "pageSize=0", "pageSize=101", "pageSize=1.5", "page=1&page=2"]) {
      const invalid = await fetch(`${baseUrl}/api/quotes?${query}`, { headers: { cookie } });
      assert.equal(invalid.status, 400, query);
      assert.equal((await invalid.json()).success, false);
    }

    const empty = await fetch(`${baseUrl}/api/quotes?page=9007199254740991&pageSize=100`, { headers: { cookie } });
    const emptyBody = await empty.json();
    assert.equal(empty.status, 200);
    assert.deepEqual(emptyBody.data.quotes, []);
    assert.equal(emptyBody.data.pagination.totalRecords, baseline + 105);
  } finally {
    await Quote.deleteMany({ email: { $regex: `^${marker}` } });
  }
});

test("public services keep the data-array response and expose bounded pages for the full catalog", async () => {
  assert.ok(Service.schema.indexes().some(([keys]) => keys.createdAt === 1 && keys._id === 1));
  const marker = `service-page-${crypto.randomUUID()}`;
  const inserted = await Service.insertMany(Array.from({ length: 105 }, (_, index) => ({
    title: `${marker}-${index}`,
    description: "Service pagination test",
    category: "Test",
    createdAt: new Date(Date.now() + index * 1000),
  })));

  try {
    const collected = [];
    let page = 1;
    let hasMore;
    do {
      const response = await fetch(`${baseUrl}/api/services?page=${page}&pageSize=100`, {
        headers: { origin: "http://localhost:3000" },
      });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("access-control-expose-headers").includes("X-Has-More"), true);
      const body = await response.json();
      assert.ok(Array.isArray(body.data));
      assert.ok(body.data.length <= 100);
      hasMore = response.headers.get("x-has-more") === "true";
      collected.push(...body.data);
      page += 1;
    } while (hasMore);

    const collectedIds = new Set(collected.map((service) => service._id));
    for (const service of inserted) assert.ok(collectedIds.has(String(service._id)));
  } finally {
    await Service.deleteMany({ title: { $regex: `^${marker}` } });
  }
});

test("public service pagination permits the maximum offset and rejects larger offsets", async () => {
  assert.equal(MAX_PUBLIC_SERVICE_OFFSET, 100000);
  const maximum = await fetch(`${baseUrl}/api/services?page=1001&pageSize=100`);
  assert.equal(maximum.status, 200);
  assert.equal(maximum.headers.get("x-current-page"), "1001");
  const excessive = await fetch(`${baseUrl}/api/services?page=1002&pageSize=100`);
  assert.equal(excessive.status, 400);
  const body = await excessive.json();
  assert.equal(body.success, false);
  assert.match(body.message, /offset cannot exceed 100000/i);
});

test("admins can archive and restore services with CSRF protection", async () => {
  assert.equal(new Service({ title: "Default", description: "Default", category: "Test" }).isArchived, false);
  const marker = `archive-${crypto.randomUUID()}`;
  const service = await Service.create({ title: marker, description: "Archive test", category: "Test" });
  const legacyId = new mongoose.Types.ObjectId();
  await Service.collection.insertOne({
    _id: legacyId,
    title: `${marker}-legacy`,
    description: "Legacy service without archive field",
    category: "Test",
    createdAt: new Date(),
  });

  try {
    for (const action of ["archive", "restore"]) {
      const anonymous = await fetch(`${baseUrl}/api/services/${service._id}/${action}`, { method: "PATCH" });
      assert.equal(anonymous.status, 401);
    }

    const adminLogin = await login();
    const cookie = cookieFrom(adminLogin);
    const loginBody = await adminLogin.json();
    const csrfToken = loginBody.data.csrfToken;
    const patchHeaders = { cookie, "x-csrf-token": csrfToken };

    const noCsrf = await fetch(`${baseUrl}/api/services/${service._id}/archive`, {
      method: "PATCH",
      headers: { cookie },
    });
    assert.equal(noCsrf.status, 403);

    const invalidId = await fetch(`${baseUrl}/api/services/not-an-object-id/archive`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(invalidId.status, 400);

    const missing = await fetch(`${baseUrl}/api/services/${new mongoose.Types.ObjectId()}/archive`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(missing.status, 404);

    const archive = await fetch(`${baseUrl}/api/services/${service._id}/archive`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(archive.status, 200);
    assert.equal((await archive.json()).success, true);
    const archivedRecord = await Service.findById(service._id).lean();
    assert.equal(archivedRecord.isArchived, true);
    assert.ok(archivedRecord.archivedAt instanceof Date);
    const firstArchivedAt = archivedRecord.archivedAt.getTime();
    const repeatedArchive = await fetch(`${baseUrl}/api/services/${service._id}/archive`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(repeatedArchive.status, 200);
    assert.equal((await Service.findById(service._id).lean()).archivedAt.getTime(), firstArchivedAt);

    const publicServices = await fetch(`${baseUrl}/api/services`);
    const publicIds = (await publicServices.json()).data.map((item) => item._id);
    assert.equal(publicIds.includes(String(service._id)), false);
    assert.equal(publicIds.includes(String(legacyId)), true);
    const adminServices = await fetch(`${baseUrl}/api/services/admin`, { headers: { cookie } });
    assert.equal(adminServices.status, 200);
    assert.ok((await adminServices.json()).data.some((item) => item._id === String(service._id) && item.isArchived));

    const legacyArchive = await fetch(`${baseUrl}/api/services/${legacyId}/archive`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(legacyArchive.status, 200);
    const legacyAfterArchive = await Service.findById(legacyId).lean();
    assert.equal(legacyAfterArchive.isArchived, true);
    assert.ok(legacyAfterArchive.archivedAt instanceof Date);

    const restore = await fetch(`${baseUrl}/api/services/${service._id}/restore`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(restore.status, 200);
    const restoredRecord = await Service.findById(service._id).lean();
    assert.equal(restoredRecord.isArchived, false);
    assert.equal(restoredRecord.archivedAt, null);
    const repeatedRestore = await fetch(`${baseUrl}/api/services/${service._id}/restore`, {
      method: "PATCH",
      headers: patchHeaders,
    });
    assert.equal(repeatedRestore.status, 200);

    const restoredPublicServices = await fetch(`${baseUrl}/api/services`);
    assert.ok((await restoredPublicServices.json()).data.some((item) => item._id === String(service._id)));
  } finally {
    await Service.deleteMany({ title: { $regex: `^${marker}` } });
    await Service.deleteOne({ _id: legacyId });
  }
});

test("archived service cleanup deletes only archived services at least seven days old", async () => {
  const marker = `cleanup-${crypto.randomUUID()}`;
  const now = new Date("2026-08-20T12:00:00.000Z");
  const cutoff = new Date(now.getTime() - ARCHIVED_SERVICE_RETENTION_MS);
  const records = [
    { title: `${marker}-old`, isArchived: true, archivedAt: new Date(cutoff.getTime() - 1) },
    { title: `${marker}-boundary`, isArchived: true, archivedAt: cutoff },
    { title: `${marker}-young`, isArchived: true, archivedAt: new Date(cutoff.getTime() + 1) },
    { title: `${marker}-active`, isArchived: false, archivedAt: new Date(cutoff.getTime() - 1000) },
    { title: `${marker}-restored`, isArchived: false, archivedAt: null },
    { title: `${marker}-legacy`, isArchived: true },
    { title: `${marker}-missing-date`, isArchived: true, archivedAt: null },
    { title: `${marker}-invalid-date`, isArchived: true, archivedAt: "not-a-date" },
  ].map((record) => ({
    _id: new mongoose.Types.ObjectId(),
    description: "Cleanup test record",
    category: "Test",
    createdAt: now,
    ...record,
  }));
  await Service.collection.insertMany(records);

  try {
    const cleanup = createArchivedServiceCleanup({ Service, now: () => now, logger: { error() {} } });
    assert.equal(await cleanup.run(), 2);
    assert.equal(await cleanup.run(), 0);
    const retained = await Service.collection.find({ _id: { $in: records.map((record) => record._id) } }).toArray();
    assert.deepEqual(new Set(retained.map((record) => record.title)), new Set([
      `${marker}-young`,
      `${marker}-active`,
      `${marker}-restored`,
      `${marker}-legacy`,
      `${marker}-missing-date`,
      `${marker}-invalid-date`,
    ]));
  } finally {
    await Service.collection.deleteMany({ _id: { $in: records.map((record) => record._id) } });
  }
});

test("public quote endpoint validates fields and malformed request bodies", async () => {
  const missing = await postQuote({ ...validQuote, description: "" });
  assert.equal(missing.status, 400);
  assert.match((await missing.json()).message, /description is required/i);

  const invalidEmail = await postQuote({ ...validQuote, email: "not-an-email" });
  assert.equal(invalidEmail.status, 400);
  assert.match((await invalidEmail.json()).message, /valid email/i);

  const invalidPhone = await postQuote({ ...validQuote, phone: "555-12" });
  assert.equal(invalidPhone.status, 400);
  assert.match((await invalidPhone.json()).message, /valid phone/i);

  const longInput = await postQuote({ ...validQuote, description: "x".repeat(5001) });
  assert.equal(longInput.status, 400);
  assert.match((await longInput.json()).message, /5000 characters/i);

  const unexpectedField = await postQuote({ ...validQuote, role: "admin" });
  assert.equal(unexpectedField.status, 400);
  assert.match((await unexpectedField.json()).message, /unexpected fields/i);

  const wrongType = await postQuote({ ...validQuote, name: ["Test User"] });
  assert.equal(wrongType.status, 400);

  const malformed = await fetch(`${baseUrl}/api/quotes`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000" },
    body: '{"name":',
  });
  assert.equal(malformed.status, 400);
  const malformedBody = await malformed.json();
  assert.equal(malformedBody.success, false);
  assert.doesNotMatch(JSON.stringify(malformedBody), /stack|SyntaxError|Unexpected end/i);
});

test("quote and service controllers do not return raw internal errors", async () => {
  const originalQuoteCreate = Quote.create;
  const originalQuoteFind = Quote.find;
  const originalServiceCreate = Service.create;
  const originalServiceFind = Service.find;
  const originalConsoleError = console.error;
  const logs = [];
  const internalMessage = "private database detail must not reach clients or logs";
  const fail = () => { throw new Error(internalMessage); };
  console.error = (...args) => logs.push(args);

  try {
    Quote.create = fail;
    Service.create = fail;
    Quote.find = () => ({ sort: fail });
    Service.find = fail;

    const quoteCreateResponse = mockResponse();
    await quoteController.createQuote({ body: validQuote }, quoteCreateResponse);
    assert.equal(quoteCreateResponse.statusCode, 500);
    assert.doesNotMatch(JSON.stringify(quoteCreateResponse.body), /private database detail/);

    const quoteListResponse = mockResponse();
    await quoteController.getQuotes({}, quoteListResponse);
    assert.equal(quoteListResponse.statusCode, 500);
    assert.doesNotMatch(JSON.stringify(quoteListResponse.body), /private database detail/);

    const serviceCreateResponse = mockResponse();
    await serviceController.createService({ body: { title: "Test", description: "Test", category: "Test" } }, serviceCreateResponse);
    assert.equal(serviceCreateResponse.statusCode, 500);
    assert.doesNotMatch(JSON.stringify(serviceCreateResponse.body), /private database detail/);

    const serviceListResponse = mockResponse();
    await serviceController.getServices({}, serviceListResponse);
    assert.equal(serviceListResponse.statusCode, 500);
    assert.doesNotMatch(JSON.stringify(serviceListResponse.body), /private database detail/);
  } finally {
    Quote.create = originalQuoteCreate;
    Quote.find = originalQuoteFind;
    Service.create = originalServiceCreate;
    Service.find = originalServiceFind;
    console.error = originalConsoleError;
  }

  assert.doesNotMatch(JSON.stringify(logs), /private database detail/);
});

test("expired and inactive admin sessions are denied on protected quote access", async () => {
  const expiryLogin = await login();
  const expiryCookie = cookieFrom(expiryLogin);
  const sessionId = decodeURIComponent(expiryCookie.split("=")[1]).slice(2).split(".")[0];
  const sessions = mongoose.connection.collection("sessions");
  const stored = await sessions.findOne({ _id: sessionId });
  assert.ok(stored);
  const sessionData = JSON.parse(stored.session);
  const originalStoredSession = { ...stored };
  sessionData.createdAt = Date.now() - 13 * 60 * 60 * 1000;
  await sessions.updateOne({ _id: sessionId }, { $set: { session: JSON.stringify(sessionData) } });
  const expiredQuotes = await fetch(`${baseUrl}/api/quotes`, { headers: { cookie: expiryCookie } });
  assert.equal(expiredQuotes.status, 401);

  await sessions.replaceOne({ _id: sessionId }, originalStoredSession, { upsert: true });
  await Admin.updateOne({ _id: activeAdmin._id }, { $set: { active: false } });
  const inactiveQuotes = await fetch(`${baseUrl}/api/quotes`, { headers: { cookie: expiryCookie } });
  assert.equal(inactiveQuotes.status, 401);
  await Admin.updateOne({ _id: activeAdmin._id }, { $set: { active: true } });
});

test("graceful shutdown closes HTTP, session store, and database once in order", async () => {
  const calls = [];
  const fakeServer = {
    listening: true,
    close(callback) { calls.push("http"); this.listening = false; callback(); },
  };
  const shutdown = createGracefulShutdown({
    server: fakeServer,
    sessionStore: { async close() { calls.push("session-store"); } },
    async closeDatabase() { calls.push("database"); },
    logger: { error() { calls.push("error"); } },
  });
  const first = shutdown();
  const second = shutdown();
  assert.equal(first, second);
  assert.equal(await first, true);
  assert.deepEqual(calls, ["http", "session-store", "database"]);
});

test("login rate limiting still applies", async () => {
  const attempts = await Promise.all(Array.from({ length: 12 }, () => login(`missing-${crypto.randomUUID()}@example.test`, "wrong")));
  assert.ok(attempts.some((attempt) => attempt.status === 429));
});

test("public quote submission is rate limited", async () => {
  const responses = await Promise.all(Array.from({ length: 12 }, () => postQuote(validQuote)));
  const statuses = responses.map((response) => response.status);
  assert.ok(statuses.includes(201), "legitimate submissions should be accepted under the limit");
  assert.ok(statuses.includes(429), "excess submissions should be throttled");
  const rejected = responses.find((response) => response.status === 429);
  const rejectedBody = await rejected.json();
  assert.equal(rejectedBody.success, false);
  assert.match(rejectedBody.message, /wait before trying again/i);
});

test("security headers are present and allowed CORS stays exact and credentialed", async () => {
  const response = await fetch(`${baseUrl}/api/services`, {
    headers: { origin: "http://localhost:3000" },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  assert.equal(response.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.equal(response.headers.get("x-powered-by"), null);
  assert.match(response.headers.get("content-security-policy"), /default-src 'none'/);
  assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/);
  assert.equal(response.headers.get("strict-transport-security"), null);

  const previousNodeEnv = process.env.NODE_ENV;
  const previousProxyTrust = app.get("trust proxy");
  try {
    process.env.NODE_ENV = "production";
    app.set("trust proxy", "loopback");
    const forwardedHttps = await fetch(`${baseUrl}/api/services`, {
      headers: { "x-forwarded-proto": "https" },
    });
    assert.equal(forwardedHttps.headers.get("strict-transport-security"), "max-age=15552000");
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    app.set("trust proxy", previousProxyTrust);
  }
});

test("proxy trust is disabled by default and requires explicit non-wildcard entries", () => {
  assert.equal(parseTrustedProxies(undefined), false);
  assert.equal(parseTrustedProxies("  "), false);
  assert.deepEqual(parseTrustedProxies("10.0.0.8, 192.0.2.0/24"), ["10.0.0.8", "192.0.2.0/24"]);
  assert.throws(() => parseTrustedProxies("*"), /explicit proxy addresses or CIDRs/);
  assert.equal(app.get("trust proxy"), false);
});

test("production cookies require Secure while local HTTP can opt out", () => {
  const configPath = require.resolve("../config/session");
  const readConfig = (nodeEnv, extraEnv, omitSecure = false) => {
    const env = { ...process.env, NODE_ENV: nodeEnv, SESSION_COOKIE_SAME_SITE: "lax", ...extraEnv };
    if (omitSecure) delete env.SESSION_COOKIE_SECURE;
    return spawnSync(process.execPath, [
      "-e", `const c=require(${JSON.stringify(configPath)}); process.stdout.write(JSON.stringify(c.sessionOptions.cookie));`,
    ], { encoding: "utf8", env });
  };
  const secure = readConfig("production", {}, true);
  assert.equal(secure.status, 0, secure.stderr);
  assert.equal(JSON.parse(secure.stdout).secure, true);
  assert.equal(JSON.parse(secure.stdout).httpOnly, true);
  assert.notEqual(readConfig("production", { SESSION_COOKIE_SECURE: "false" }).status, 0);
  assert.notEqual(readConfig("production", { SESSION_COOKIE_SECURE: "false", SESSION_COOKIE_SAME_SITE: "none" }).status, 0);
  const localHttp = readConfig("development", { SESSION_COOKIE_SECURE: "false" });
  assert.equal(localHttp.status, 0, localHttp.stderr);
  assert.equal(JSON.parse(localHttp.stdout).secure, false);
  assert.equal(JSON.parse(localHttp.stdout).sameSite, "lax");
});
