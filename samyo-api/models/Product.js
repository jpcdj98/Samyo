const mongoose = require("mongoose");

// Embedded sub-document: one price per bottle size.
const sizeSchema = new mongoose.Schema(
  { ml: { type: Number, required: true, enum: [30, 50, 100] }, price: { type: Number, required: true, min: 0 } },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true, enum: ["floral", "fresh", "woody", "sweet"], index: true },
    description: { type: String, trim: true },
    notes: { top: String, heart: String, base: String },       // embedded
    colors: { tint: String, bottle: String },                  // embedded (used by the front-end art)
    sizes: {
      type: [sizeSchema],
      validate: [(v) => v.length > 0, "At least one size is required"]
    },
    stock: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true }                 // soft delete flag
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
