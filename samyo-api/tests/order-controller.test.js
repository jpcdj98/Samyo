const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Cart = require("../models/Cart");
const orders = require("../controllers/orderController");

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test("a failed order save restores stock already reserved", async () => {
  const originalFind = Product.find;
  const originalUpdateOne = Product.updateOne;
  const originalTransaction = mongoose.connection.transaction;
  const originalValidate = Order.prototype.validate;
  const originalSave = Order.prototype.save;
  const stockUpdates = [];
  let attemptedOrder;
  const productId = new mongoose.Types.ObjectId();
  Product.find = async () => [{
    _id: productId,
    slug: "dalandan",
    name: "Dalandan",
    isActive: true,
    stock: 5,
    sizes: [{ ml: 50, price: 1490 }]
  }];
  Product.updateOne = async (filter, update) => {
    stockUpdates.push(update.$inc.stock);
    return { modifiedCount: 1 };
  };
  mongoose.connection.transaction = async () => {
    const error = new Error("Transactions are not supported by this test database.");
    error.code = 20;
    throw error;
  };
  Order.prototype.validate = async function () {};
  Order.prototype.save = async function () {
    attemptedOrder = this;
    throw new Error("simulated database failure");
  };
  try {
    await assert.rejects(orders.create({
      auth: { sub: "64b000000000000000000001" },
      body: {
        items: [{ productSlug: "dalandan", sizeMl: 50, qty: 1, unitPrice: 1 }],
        shipping: { fullName: "Test", mobile: "09170000000", street: "1 Main St", city: "Manila", province: "NCR" },
        paymentMethod: "cod"
      }
    }, response()), /simulated database failure/);
    assert.equal(attemptedOrder.items[0].unitPrice, 1490);
    assert.deepEqual(stockUpdates, [-1, 1]);
  } finally {
    Product.find = originalFind;
    Product.updateOne = originalUpdateOne;
    mongoose.connection.transaction = originalTransaction;
    Order.prototype.validate = originalValidate;
    Order.prototype.save = originalSave;
  }
});

test("cart checkout prices items from MongoDB and clears only the signed-in user's cart", async () => {
  const originalFind = Product.find;
  const originalUpdateOne = Product.updateOne;
  const originalTransaction = mongoose.connection.transaction;
  const originalFindCart = Cart.findOne;
  const originalDeleteCart = Cart.deleteOne;
  const originalSave = Order.prototype.save;
  const productId = new mongoose.Types.ObjectId();
  const userId = "64b000000000000000000002";
  const stockUpdates = [];
  let cartFilter;
  let deletedCartFilter;
  let savedOrder;
  Product.find = async () => [{
    _id: productId,
    slug: "dalandan",
    name: "Dalandan",
    isActive: true,
    stock: 5,
    sizes: [{ ml: 50, price: 1490 }]
  }];
  Product.updateOne = async (filter, update) => {
    stockUpdates.push(update.$inc.stock);
    return { modifiedCount: 1 };
  };
  mongoose.connection.transaction = async (callback) => callback({});
  Cart.findOne = (filter) => {
    cartFilter = filter;
    return { populate: async () => ({ __v: 0, items: [{ product: { slug: "dalandan" }, sizeMl: 50, qty: 1 }] }) };
  };
  Cart.deleteOne = async (filter) => { deletedCartFilter = filter; return { deletedCount: 1 }; };
  Order.prototype.save = async function () { savedOrder = this; };
  try {
    const res = response();
    await orders.create({
      auth: { sub: userId },
      body: {
        shipping: { fullName: "Test", mobile: "09170000000", street: "1 Main St", city: "Manila", province: "NCR" },
        paymentMethod: "gcash"
      }
    }, res);
    assert.equal(res.statusCode, 201);
    assert.equal(savedOrder.items[0].unitPrice, 1490);
    assert.deepEqual(cartFilter, { user: userId });
    assert.deepEqual(deletedCartFilter, { user: userId, __v: 0 });
    assert.deepEqual(stockUpdates, [-1]);
  } finally {
    Product.find = originalFind;
    Product.updateOne = originalUpdateOne;
    mongoose.connection.transaction = originalTransaction;
    Cart.findOne = originalFindCart;
    Cart.deleteOne = originalDeleteCart;
    Order.prototype.save = originalSave;
  }
});

test("cancelling an eligible order restores inventory", async () => {
  const originalFindOrder = Order.findOne;
  const originalUpdateOrder = Order.findOneAndUpdate;
  const originalUpdateProduct = Product.updateOne;
  const productId = new mongoose.Types.ObjectId();
  let stockAdded = 0;
  Order.findOne = async () => ({
    _id: new mongoose.Types.ObjectId(),
    status: "preparing",
    items: [{ product: productId, qty: 2 }]
  });
  Order.findOneAndUpdate = async () => ({ status: "cancelled" });
  Product.updateOne = async (filter, update) => {
    stockAdded += update.$inc.stock;
    return { modifiedCount: 1 };
  };
  try {
    const res = response();
    await orders.updateStatus({
      params: { orderNumber: "SMY-TEST" },
      body: { status: "cancelled" }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(stockAdded, 2);
  } finally {
    Order.findOne = originalFindOrder;
    Order.findOneAndUpdate = originalUpdateOrder;
    Product.updateOne = originalUpdateProduct;
  }
});
