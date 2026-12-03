const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String, required: true, unique: true, lowercase: true, trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"]
    },
    passwordHash: { type: String, required: true, select: false }, // never returned unless asked for
    role: { type: String, enum: ["customer", "admin"], default: "customer" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

// Hide the hash and version key whenever a user is sent as JSON.
userSchema.set("toJSON", {
  transform: (doc, ret) => { delete ret.passwordHash; delete ret.__v; return ret; }
});

module.exports = mongoose.model("User", userSchema);
