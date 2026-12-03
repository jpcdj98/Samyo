const test = require("node:test");
const assert = require("node:assert/strict");
const jwtConfig = require("../config/jwt");

test("production refuses a missing or placeholder JWT secret", () => {
  const oldMode = process.env.NODE_ENV;
  const oldSecret = process.env.JWT_SECRET;
  process.env.NODE_ENV = "production";
  try {
    delete process.env.JWT_SECRET;
    assert.throws(() => jwtConfig.assertJwtConfig(), /JWT_SECRET/);
    process.env.JWT_SECRET = "replace-with-a-private-random-secret-at-least-32-characters";
    assert.throws(() => jwtConfig.assertJwtConfig(), /JWT_SECRET/);
    process.env.JWT_SECRET = "a".repeat(32);
    assert.equal(jwtConfig.assertJwtConfig(), "a".repeat(32));
  } finally {
    if (oldMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldMode;
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  }
});
