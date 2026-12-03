require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");

async function bootstrapAdmin() {
  const name = process.env.ADMIN_NAME;
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12) {
    throw new Error("Set ADMIN_NAME, a valid ADMIN_EMAIL, and an ADMIN_PASSWORD of at least 12 characters.");
  }
  await connectDB(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/samyo");
  if (await User.exists({ role: "admin" })) {
    throw new Error("An admin account already exists; no account was changed.");
  }
  if (await User.exists({ email: email.toLowerCase() })) {
    throw new Error("That email already belongs to an account; no account was changed.");
  }
  await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash: await bcrypt.hash(password, 12),
    role: "admin"
  });
  console.log("Admin account created. Keep the credentials private and unset the ADMIN_* variables.");
}

bootstrapAdmin()
  .catch((err) => {
    console.error("Could not create admin:", err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
