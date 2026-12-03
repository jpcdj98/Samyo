const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { signToken } = require("../config/jwt");

const emailOk = (e) => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// POST /api/auth/register  { name, email, password }
exports.register = async (req, res) => {
  const { name, email, password } = req.body || {};
  const normalizedName = typeof name === "string" ? name.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalizedName || !emailOk(normalizedEmail) || typeof password !== "string" || password.length < 8)
    return res.status(400).json({ error: "Name, a valid email and a password of 8+ characters are required." });

  if (await User.exists({ email: normalizedEmail }))
    return res.status(409).json({ error: "Email already registered." });

  const user = await User.create({ name: normalizedName, email: normalizedEmail, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ user, token: signToken(user) });
};

// POST /api/auth/login  { email, password }
exports.login = async (req, res) => {
  const { email, password } = req.body || {};
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!emailOk(normalizedEmail) || typeof password !== "string" || !password)
    return res.status(400).json({ error: "Email and password are required." });

  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");
  // Same message for unknown email and wrong password.
  if (!user || user.isActive === false || !(await bcrypt.compare(password, user.passwordHash)))
    return res.status(401).json({ error: "Invalid email or password." });

  res.json({ user, token: signToken(user) });
};

// GET /api/auth/me  (protected)
exports.me = async (req, res) => {
  const user = await User.findById(req.auth.sub);
  if (!user || user.isActive === false) return res.status(401).json({ error: "User no longer exists." });
  res.json({ user });
};

// PATCH /api/auth/me { name?, email? }
exports.updateMe = async (req, res) => {
  const body = req.body || {};
  const updates = {};
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80) return res.status(400).json({ error: "Name must be 1 to 80 characters." });
    updates.name = name;
  }
  if (body.email !== undefined) {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!emailOk(email)) return res.status(400).json({ error: "Enter a valid email address." });
    if (await User.exists({ email, _id: { $ne: req.auth.sub } }))
      return res.status(409).json({ error: "Email already registered." });
    updates.email = email;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide a name or email to update." });
  const user = await User.findByIdAndUpdate(req.auth.sub, { $set: updates }, { new: true, runValidators: true });
  if (!user || user.isActive === false) return res.status(404).json({ error: "User not found." });
  res.json({ user });
};
