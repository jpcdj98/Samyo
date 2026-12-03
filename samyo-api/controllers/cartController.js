const Cart = require("../models/Cart");
const Product = require("../models/Product");

const quantityOk = (qty) => Number.isInteger(Number(qty)) && Number(qty) >= 1 && Number(qty) <= 10;

async function getCartData(userId) {
  const cart = await Cart.findOne({ user: userId }).populate("items.product");
  const items = (cart ? cart.items : []).map((item) => {
    const product = item.product;
    const size = product && product.sizes.find((s) => s.ml === item.sizeMl);
    const available = Boolean(product && product.isActive && size && product.stock >= item.qty);
    const unitPrice = size ? size.price : 0;
    return {
      product: product ? {
        slug: product.slug,
        name: product.name,
        category: product.category,
        colors: product.colors
      } : null,
      sizeMl: item.sizeMl,
      qty: item.qty,
      unitPrice,
      lineTotal: unitPrice * item.qty,
      available,
      stock: product ? product.stock : 0
    };
  });
  const subtotal = items.reduce((sum, item) => sum + (item.available ? item.lineTotal : 0), 0);
  return {
    items,
    count: items.reduce((sum, item) => sum + item.qty, 0),
    subtotal,
    unavailableCount: items.filter((item) => !item.available).length
  };
}

async function findProduct(req, res) {
  const body = req.body || {};
  const slug = typeof body.productSlug === "string" ? body.productSlug.trim().toLowerCase() : "";
  if (!slug) {
    res.status(400).json({ error: "A product slug is required." });
    return null;
  }
  const product = await Product.findOne({ slug, isActive: true });
  if (!product) {
    res.status(404).json({ error: "Product not found." });
    return null;
  }
  const sizeMl = Number(body.sizeMl);
  const size = product.sizes.find((entry) => entry.ml === sizeMl);
  if (!size) {
    res.status(400).json({ error: product.name + " is not sold in that size." });
    return null;
  }
  return { product, sizeMl };
}

async function getOrCreateCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = new Cart({ user: userId, items: [] });
  return cart;
}

exports.getMine = async (req, res) => {
  res.json({ cart: await getCartData(req.auth.sub) });
};

exports.addItem = async (req, res) => {
  const qty = Number(req.body && req.body.qty);
  if (!quantityOk(qty)) return res.status(400).json({ error: "Quantity must be 1 to 10." });
  const found = await findProduct(req, res);
  if (!found) return;
  const { product, sizeMl } = found;
  const cart = await getOrCreateCart(req.auth.sub);
  const existing = cart.items.find((item) => String(item.product) === String(product._id) && item.sizeMl === sizeMl);
  const nextQty = (existing ? existing.qty : 0) + qty;
  if (nextQty > 10) return res.status(400).json({ error: "A cart item cannot exceed 10." });
  if (nextQty > product.stock) return res.status(409).json({ error: "Not enough stock available." });
  if (existing) existing.qty = nextQty;
  else cart.items.push({ product: product._id, sizeMl, qty });
  await cart.save();
  res.json({ cart: await getCartData(req.auth.sub) });
};

exports.updateItem = async (req, res) => {
  const qty = Number(req.body && req.body.qty);
  if (!quantityOk(qty)) return res.status(400).json({ error: "Quantity must be 1 to 10." });
  const found = await findProduct(req, res);
  if (!found) return;
  const { product, sizeMl } = found;
  if (qty > product.stock) return res.status(409).json({ error: "Not enough stock available." });
  const cart = await Cart.findOne({ user: req.auth.sub });
  const item = cart && cart.items.find((entry) => String(entry.product) === String(product._id) && entry.sizeMl === sizeMl);
  if (!item) return res.status(404).json({ error: "Cart item not found." });
  item.qty = qty;
  await cart.save();
  res.json({ cart: await getCartData(req.auth.sub) });
};

exports.removeItem = async (req, res) => {
  const sizeMl = Number(req.params.sizeMl);
  const product = await Product.findOne({ slug: String(req.params.slug).toLowerCase() }).select("_id");
  if (!product) return res.status(404).json({ error: "Product not found." });
  const cart = await Cart.findOne({ user: req.auth.sub });
  if (!cart) return res.status(404).json({ error: "Cart item not found." });
  const originalLength = cart.items.length;
  cart.items = cart.items.filter((item) => String(item.product) !== String(product._id) || item.sizeMl !== sizeMl);
  if (cart.items.length === originalLength) return res.status(404).json({ error: "Cart item not found." });
  await cart.save();
  res.json({ cart: await getCartData(req.auth.sub) });
};

exports.clear = async (req, res) => {
  await Cart.deleteOne({ user: req.auth.sub });
  res.json({ cart: await getCartData(req.auth.sub) });
};
