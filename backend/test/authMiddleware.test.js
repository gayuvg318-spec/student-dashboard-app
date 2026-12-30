const assert = require("node:assert/strict");
const { test } = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-secret-with-at-least-32-bytes";
const { requireAuth, requireRole } = require("../middleware/requireAuth");

function response() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function makeToken(role = "student") {
  return jwt.sign(
    { email: "person@student.local", role },
    process.env.JWT_SECRET,
    { subject: "user-1", issuer: "studenthub-api", audience: "studenthub" },
  );
}

test("requireAuth rejects missing and invalid bearer tokens", () => {
  for (const authorization of ["", "Bearer invalid"]) {
    const res = response();
    let nextCalled = false;
    requireAuth({ get: () => authorization }, res, () => { nextCalled = true; });
    assert.equal(res.statusCode, 401);
    assert.equal(nextCalled, false);
  }
});

test("requireAuth verifies the token and attaches a minimal user", () => {
  const req = { get: () => `Bearer ${makeToken("admin")}` };
  const res = response();
  let nextCalled = false;

  requireAuth(req, res, () => { nextCalled = true; });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, {
    id: "user-1",
    email: "person@student.local",
    role: "admin",
  });
});

test("requireRole permits an admin and rejects a student for admin-only routes", () => {
  const allowedResponse = response();
  let adminNextCalled = false;
  requireRole("admin")({ user: { role: "admin" } }, allowedResponse, () => { adminNextCalled = true; });
  assert.equal(adminNextCalled, true);

  const deniedResponse = response();
  let studentNextCalled = false;
  requireRole("admin")({ user: { role: "student" } }, deniedResponse, () => { studentNextCalled = true; });
  assert.equal(deniedResponse.statusCode, 403);
  assert.equal(studentNextCalled, false);
});
