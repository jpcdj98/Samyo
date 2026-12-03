const jwt = require("jsonwebtoken");

// Read lazily so values from .env are already loaded.
const secret = () => {
  const value = process.env.JWT_SECRET;
  if (process.env.NODE_ENV === "production" &&
      (!value || value.length < 32 || /change-this|replace-with|dev-secret/i.test(value))) {
    throw new Error("Set JWT_SECRET to a private random value of at least 32 characters in production.");
  }
  return value || "dev-secret-change-me";
};
const expires = () => process.env.JWT_EXPIRES || "2h";

const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, secret(), { expiresIn: expires() });
const verifyToken = (token) => jwt.verify(token, secret());

module.exports = { signToken, verifyToken, assertJwtConfig: () => secret() };
