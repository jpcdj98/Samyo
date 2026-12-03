const Product = require("../models/Product");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FIELDS = ["slug", "name", "category", "description", "notes", "colors", "sizes", "stock", "isActive"];
const pick = (body) => Object.fromEntries(FIELDS.filter((f) => body && body[f] !== undefined).map((f) => [f, body[f]]));

// GET /api/products?category=floral&q=sam
exports.list = async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.category = String(req.query.category).toLowerCase();
  if (req.query.q) filter.name = new RegExp(escapeRegex(String(req.query.q)), "i");
  const products = await Product.find(filter).sort({ name: 1 });
  res.json({ count: products.length, products });
};

// GET /api/products/admin/all (admin)
exports.listAll = async (req, res) => {
  const products = await Product.find({}).sort({ isActive: -1, name: 1 });
  res.json({ count: products.length, products });
};

// GET /api/products/:slug
exports.getBySlug = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug.toLowerCase(), isActive: true });
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product });
};

// GET /api/products/admin/:slug (admin)
exports.getAdminBySlug = async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug.toLowerCase() });
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product });
};

// POST /api/products  (admin)
exports.create = async (req, res) => {
  const product = await Product.create(pick(req.body));
  res.status(201).json({ product });
};

// PUT /api/products/:slug  (admin)
exports.update = async (req, res) => {
  const product = await Product.findOneAndUpdate({ slug: req.params.slug.toLowerCase() }, pick(req.body), {
    new: true, runValidators: true
  });
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ product });
};

// DELETE /api/products/:slug  (admin) - soft delete, so old orders still make sense
exports.remove = async (req, res) => {
  const product = await Product.findOneAndUpdate({ slug: req.params.slug.toLowerCase() }, { isActive: false }, { new: true });
  if (!product) return res.status(404).json({ error: "Product not found" });
  res.json({ message: "Product hidden from the shop", product });
};
