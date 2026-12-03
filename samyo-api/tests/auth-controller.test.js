const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const auth = require("../controllers/authController");

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test("public registration always creates a customer, even if a role is submitted", async () => {
  const originalExists = User.exists;
  const originalCreate = User.create;
  const oldSecret = process.env.JWT_SECRET;
  const oldMode = process.env.NODE_ENV;
  let created;
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-only-signing-secret-with-enough-length-32";
  User.exists = async () => null;
  User.create = async (data) => {
    created = data;
    return { id: "64b000000000000000000001", role: "customer", name: data.name, email: data.email };
  };
  try {
    const res = response();
    await auth.register({
      body: { name: "Test User", email: "TEST@example.com", password: "long-enough-password", role: "admin" }
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(created.email, "test@example.com");
    assert.equal(Object.prototype.hasOwnProperty.call(created, "role"), false);
    assert.equal(res.body.user.role, "customer");
    assert.ok(res.body.token);
  } finally {
    User.exists = originalExists;
    User.create = originalCreate;
    if (oldMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldMode;
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
});
