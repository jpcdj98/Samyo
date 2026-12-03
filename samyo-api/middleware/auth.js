const { verifyToken } = require("../config/jwt");
const User = require("../models/User");

// Requires "Authorization: Bearer <token>"
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.auth = verifyToken(token); // { sub: userId, role }
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
  return User.findById(req.auth.sub).select("role isActive").then((user) => {
    if (!user || user.isActive === false) return res.status(401).json({ error: "Account is unavailable." });
    req.auth.role = user.role;
    next();
  }).catch(next);
}

function requireAdmin(req, res, next) {
  if (!req.auth || req.auth.role !== "admin") return res.status(403).json({ error: "Admins only" });
  next();
}

module.exports = { requireAuth, requireAdmin };
