const test = require("node:test");
const assert = require("node:assert/strict");
const User = require("../models/User");
const admin = require("../controllers/adminController");
const auth = require("../controllers/authController");
const { signToken } = require("../config/jwt");
const { requireAuth } = require("../middleware/auth");

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test("admin-created accounts are customers and store a password hash", async () => {
  const originalExists = User.exists;
  const originalCreate = User.create;
  let created;
  User.exists = async () => null;
  User.create = async (data) => {
    created = data;
    return { _id: "64b000000000000000000001", name: data.name, email: data.email, role: data.role };
  };
  try {
    const res = response();
    await admin.createUser({
      body: { name: "  Buyer  ", email: "BUYER@example.com", password: "password-123", role: "admin" }
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(created.name, "Buyer");
    assert.equal(created.email, "buyer@example.com");
    assert.equal(created.role, "customer");
    assert.notEqual(created.passwordHash, "password-123");
    assert.equal(res.body.user.role, "customer");
  } finally {
    User.exists = originalExists;
    User.create = originalCreate;
  }
});

test("admin customer updates scope to customer role and ignore role changes", async () => {
  const originalUpdate = User.findOneAndUpdate;
  let args;
  User.findOneAndUpdate = async function () {
    args = Array.from(arguments);
    return { _id: args[0]._id, name: args[1].$set.name, role: "customer" };
  };
  try {
    const res = response();
    await admin.updateUser({
      params: { id: "64b000000000000000000001" },
      body: { name: "Updated", role: "admin" }
    }, res);
    assert.deepEqual(args[0], { _id: "64b000000000000000000001", role: "customer" });
    assert.deepEqual(args[1], { $set: { name: "Updated" } });
    assert.equal(res.body.user.role, "customer");
  } finally {
    User.findOneAndUpdate = originalUpdate;
  }
});

test("admin deletion deactivates customer instead of removing its record", async () => {
  const originalUpdate = User.findOneAndUpdate;
  let args;
  User.findOneAndUpdate = async function () {
    args = Array.from(arguments);
    return { _id: args[0]._id, isActive: args[1].$set.isActive };
  };
  try {
    const res = response();
    await admin.deleteUser({ params: { id: "64b000000000000000000001" } }, res);
    assert.equal(args[0].role, "customer");
    assert.deepEqual(args[1], { $set: { isActive: false } });
    assert.equal(res.body.user.isActive, false);
  } finally {
    User.findOneAndUpdate = originalUpdate;
  }
});

test("profile updates whitelist name and email instead of accepting role", async () => {
  const originalUpdate = User.findByIdAndUpdate;
  const originalExists = User.exists;
  let args;
  User.exists = async () => null;
  User.findByIdAndUpdate = async function () {
    args = Array.from(arguments);
    return { name: args[1].$set.name, role: "customer" };
  };
  try {
    const res = response();
    await auth.updateMe({
      auth: { sub: "64b000000000000000000001" },
      body: { name: "New name", role: "admin" }
    }, res);
    assert.deepEqual(args[1], { $set: { name: "New name" } });
    assert.equal(res.body.user.role, "customer");
  } finally {
    User.findByIdAndUpdate = originalUpdate;
    User.exists = originalExists;
  }
});

test("authentication rejects deactivated users and refreshes the role from MongoDB", async () => {
  const originalFindById = User.findById;
  const oldSecret = process.env.JWT_SECRET;
  const oldMode = process.env.NODE_ENV;
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-only-signing-secret-with-enough-length-32";
  try {
    const token = signToken({ id: "64b000000000000000000001", role: "admin" });
    const req = { headers: { authorization: "Bearer " + token } };
    const res = response();
    var proceeded = false;
    User.findById = () => ({ select: async () => ({ role: "customer", isActive: true }) });
    await requireAuth(req, res, () => { proceeded = true; });
    assert.equal(proceeded, true);
    assert.equal(req.auth.role, "customer");

    proceeded = false;
    const inactiveRes = response();
    User.findById = () => ({ select: async () => ({ role: "customer", isActive: false }) });
    await requireAuth(req, inactiveRes, () => { proceeded = true; });
    assert.equal(proceeded, false);
    assert.equal(inactiveRes.statusCode, 401);
  } finally {
    User.findById = originalFindById;
    if (oldMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldMode;
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
});
