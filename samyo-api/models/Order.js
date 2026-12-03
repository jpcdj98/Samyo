const mongoose = require("mongoose");
const { ObjectId } = mongoose.Schema.Types;

// Embedded line item. Name and price are copied (a "snapshot") so old orders
// keep their original price even if the product changes later.
const itemSchema = new mongoose.Schema(
  {
    product: { type: ObjectId, ref: "Product", required: true }, // reference
    name: { type: String, required: true },
    sizeMl: { type: Number, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1, max: 10 }
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    user: { type: ObjectId, ref: "User", required: true, index: true }, // reference
    items: { type: [itemSchema], validate: [(v) => v.length > 0, "An order needs at least one item"] },
    shipping: {
      fullName: { type: String, required: true, trim: true },
      mobile: { type: String, required: true, trim: true },
      street: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      province: { type: String, required: true, trim: true }
    },
    payment: {
      method: { type: String, required: true, enum: ["gcash", "maya", "cod"] },
      status: { type: String, enum: ["pending", "paid", "failed"], default: "pending" }
    },
    subtotal: { type: Number, required: true, min: 0 },
    deliveryFee: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["placed", "preparing", "shipped", "delivered", "cancelled"],
      default: "placed"
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
