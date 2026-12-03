const bcrypt = require("bcryptjs");
const User = require("../models/User");

exports.listUsers = async (req, res) => {
  const users = await User.find({ role: "customer" }, "name email role isActive createdAt").sort({ createdAt: -1 });
  res.json({ count: users.length, users });
};

exports.getUser = async (req, res) => {
  const user = await User.findOne({ _id: req.params.id, role: "customer" }, "name email role isActive createdAt");
  if (!user) return res.status(404).json({ error: "Customer not found." });
  res.json({ user });
};

exports.createUser = async (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name || name.length > 80 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      typeof body.password !== "string" || body.password.length < 8) {
    return res.status(400).json({ error: "Name, valid email, and a password of 8+ characters are required." });
  }
  if (await User.exists({ email })) return res.status(409).json({ error: "Email already registered." });
  const user = await User.create({
    name,
    email,
    passwordHash: await bcrypt.hash(body.password, 10),
    role: "customer",
    isActive: true
  });
  res.status(201).json({ user });
};

exports.updateUser = async (req, res) => {
  const body = req.body || {};
  const updates = {};
  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name || name.length > 80) return res.status(400).json({ error: "Name must be 1 to 80 characters." });
    updates.name = name;
  }
  if (body.email !== undefined) {
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
    if (await User.exists({ email, _id: { $ne: req.params.id } }))
      return res.status(409).json({ error: "Email already registered." });
    updates.email = email;
  }
  if (body.password !== undefined) {
    if (typeof body.password !== "string" || body.password.length < 8)
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    updates.passwordHash = await bcrypt.hash(body.password, 10);
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") return res.status(400).json({ error: "isActive must be true or false." });
    updates.isActive = body.isActive;
  }
  if (!Object.keys(updates).length) return res.status(400).json({ error: "Provide customer fields to update." });

  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: "customer" },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!user) return res.status(404).json({ error: "Customer not found." });
  res.json({ user });
};

exports.deleteUser = async (req, res) => {
  const user = await User.findOneAndUpdate(
    { _id: req.params.id, role: "customer" },
    { $set: { isActive: false } },
    { new: true }
  );
  if (!user) return res.status(404).json({ error: "Customer not found." });
  res.json({ message: "Customer account deactivated.", user });
};
