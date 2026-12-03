const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: ObjectId, ref: "Product", required: true },
    sizeMl: { type: Number, required: true, enum: [30, 50, 100] },
    qty: { type: Number, required: true, min: 1, max: 10 }
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true, unique: true, index: true },
    items: { type: [cartItemSchema], default: [] }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cart", cartSchema);
