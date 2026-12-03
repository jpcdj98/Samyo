const crypto = require("crypto");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Cart = require("../models/Cart");

const FREE_DELIVERY_OVER = 1500;
const DELIVERY_FEE = 99;
const STATUS_TRANSITIONS = {
  placed: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: []
};
const bad = (res, msg) => res.status(400).json({ error: msg });

async function adjustStock(entries, amount) {
  const completed = [];
  try {
    for (const [id, qty] of entries) {
      const result = await Product.updateOne({ _id: id }, { $inc: { stock: amount * qty } });
      if (result.modifiedCount !== 1) throw new Error("Could not update stock for product " + id);
      completed.push([id, qty]);
    }
  } catch (err) {
    const rollbackErrors = [];
    for (const [id, qty] of completed.reverse()) {
      try {
        const result = await Product.updateOne({ _id: id }, { $inc: { stock: -amount * qty } });
        if (result.modifiedCount !== 1) throw new Error("Could not restore stock for product " + id);
      } catch (rollbackError) {
        rollbackErrors.push(rollbackError);
      }
    }
    if (rollbackErrors.length) {
      console.error("Stock compensation failed:", rollbackErrors);
      err.stockCompensationFailed = true;
    }
    throw err;
  }
}

function transactionsUnsupported(err) {
  return Boolean(err && (
    err.code === 20 ||
    /transaction numbers are only allowed|replica set|mongos.*transaction/i.test(err.message || "")
  ));
}

// POST /api/orders (logged in)
// Checkout uses the signed-in user's database cart. Legacy item payloads are
// also accepted, but prices and availability are always read from MongoDB.
exports.create = async (req, res) => {
  const body = req.body || {};
  const usesCart = !Array.isArray(body.items);
  const cart = usesCart
    ? await Cart.findOne({ user: req.auth.sub }).populate("items.product")
    : null;
  const requestedItems = usesCart
    ? (cart ? cart.items.map((item) => ({
      productSlug: item.product && item.product.slug,
      sizeMl: item.sizeMl,
      qty: item.qty
    })) : [])
    : body.items;

  if (!Array.isArray(requestedItems) || requestedItems.length === 0)
    return bad(res, "Add at least one item.");
  if (requestedItems.length > 50) return bad(res, "An order cannot contain more than 50 line items.");

  const normalized = requestedItems.map((item) => ({
    productSlug: item && typeof item.productSlug === "string" ? item.productSlug.trim().toLowerCase() : "",
    sizeMl: Number(item && item.sizeMl),
    qty: Number(item && item.qty)
  }));
  const products = await Product.find({
    slug: { $in: normalized.map((item) => item.productSlug).filter(Boolean) },
    isActive: true
  });
  const bySlug = Object.fromEntries(products.map((product) => [product.slug, product]));

  const lines = [];
  const need = new Map();
  for (const item of normalized) {
    const product = bySlug[item.productSlug];
    if (!product) return bad(res, "Unknown or unavailable product: " + item.productSlug);
    const size = product.sizes.find((entry) => entry.ml === item.sizeMl);
    if (!size) return bad(res, product.name + " is not sold in " + item.sizeMl + " ml.");
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 10)
      return bad(res, "Quantity must be 1 to 10.");
    lines.push({
      product: product._id,
      name: product.name,
      sizeMl: item.sizeMl,
      unitPrice: size.price,
      qty: item.qty
    });
    need.set(String(product._id), (need.get(String(product._id)) || 0) + item.qty);
  }

  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  const deliveryFee = subtotal >= FREE_DELIVERY_OVER ? 0 : DELIVERY_FEE;
  const order = new Order({
    orderNumber: "SMY-" + Date.now().toString(36).toUpperCase() + "-" + crypto.randomBytes(2).toString("hex").toUpperCase(),
    user: req.auth.sub,
    items: lines,
    shipping: body.shipping,
    payment: { method: body.paymentMethod },
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee
  });
  await order.validate();

  const stockNeeded = Array.from(need.entries());
  let useCompensation = false;
  try {
    await mongoose.connection.transaction(async (session) => {
      for (const [id, qty] of stockNeeded) {
        const result = await Product.updateOne(
          { _id: id, isActive: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { session }
        );
        if (result.modifiedCount !== 1) {
          const error = new Error("Not enough stock for one of the items.");
          error.code = "STOCK_CONFLICT";
          throw error;
        }
      }
      await order.save({ session });
      if (usesCart) {
        const cleared = await Cart.deleteOne({ user: req.auth.sub, __v: cart.__v }, { session });
        if (cleared.deletedCount !== 1) {
          const error = new Error("The cart changed during checkout.");
          error.code = "CART_CHANGED";
          throw error;
        }
      }
    });
  } catch (err) {
    if (err.code === "STOCK_CONFLICT") {
      return res.status(409).json({ error: err.message });
    }
    if (err.code === "CART_CHANGED") {
      return res.status(409).json({ error: "Your cart changed during checkout. Review it and try again." });
    }
    if (!transactionsUnsupported(err)) throw err;
    useCompensation = true;
  }

  if (useCompensation) {
    const taken = [];
    try {
      for (const [id, qty] of stockNeeded) {
        const result = await Product.updateOne(
          { _id: id, isActive: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } }
        );
        if (result.modifiedCount !== 1) {
          await adjustStock(taken, 1);
          return res.status(409).json({ error: "Not enough stock for one of the items." });
        }
        taken.push([id, qty]);
      }
      await order.save();
    } catch (err) {
      if (taken.length) {
        try {
          await adjustStock(taken, 1);
        } catch (rollbackError) {
          console.error("Could not restore stock after failed order:", rollbackError);
        }
      }
      throw err;
    }

    if (usesCart) {
      try {
        const cleared = await Cart.deleteOne({ user: req.auth.sub, __v: cart.__v });
        if (cleared.deletedCount !== 1) {
          return res.status(201).json({
            order,
            warning: "Order placed, but your cart changed during checkout and was not cleared. Review it before ordering again."
          });
        }
      } catch (err) {
        console.error("Order was created but the cart could not be cleared:", err);
        return res.status(201).json({
          order,
          warning: "Order placed, but the cart could not be cleared. Review it before ordering again."
        });
      }
    }
    res.status(201).json({ order });
    return;
  }
  res.status(201).json({ order });
};

// GET /api/orders (my orders, newest first)
exports.listMine = async (req, res) => {
  const orders = await Order.find({ user: req.auth.sub }).sort({ createdAt: -1 });
  res.json({ count: orders.length, orders });
};

// GET /api/orders/admin/all (admin)
exports.listAll = async (req, res) => {
  const orders = await Order.find({}).populate("user", "name email").sort({ createdAt: -1 });
  res.json({ count: orders.length, orders });
};

// GET /api/orders/:orderNumber (only if it is mine; admins can see any)
exports.getOne = async (req, res) => {
  const filter = { orderNumber: req.params.orderNumber.toUpperCase() };
  if (req.auth.role !== "admin") filter.user = req.auth.sub;
  const order = await Order.findOne(filter).populate("user", "name email");
  if (!order) return res.status(404).json({ error: "Order not found" });
  res.json({ order });
};

// PATCH /api/orders/:orderNumber/status (admin) { status }
exports.updateStatus = async (req, res) => {
  const nextStatus = req.body && req.body.status;
  if (!Object.prototype.hasOwnProperty.call(STATUS_TRANSITIONS, nextStatus))
    return bad(res, "Invalid order status.");

  const order = await Order.findOne({ orderNumber: req.params.orderNumber.toUpperCase() });
  if (!order) return res.status(404).json({ error: "Order not found" });
  if (nextStatus === order.status) return res.json({ order });
  if (!STATUS_TRANSITIONS[order.status].includes(nextStatus))
    return res.status(409).json({ error: "That order status transition is not allowed." });

  const previousStatus = order.status;
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: previousStatus },
    { status: nextStatus },
    { new: true, runValidators: true }
  );
  if (!updated) return res.status(409).json({ error: "The order changed; refresh and try again." });

  if (nextStatus === "cancelled") {
    const quantities = new Map();
    for (const item of order.items) {
      const id = String(item.product);
      quantities.set(id, (quantities.get(id) || 0) + item.qty);
    }
    try {
      await adjustStock(Array.from(quantities.entries()), 1);
    } catch (err) {
      try {
        await Order.updateOne({ _id: order._id, status: "cancelled" }, { status: previousStatus });
      } catch (rollbackError) {
        console.error("Could not restore order status after stock compensation failed:", rollbackError);
      }
      throw err;
    }
  }

  res.json({ order: updated });
};
