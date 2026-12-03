// Fills the database with starter data. WARNING: empties users, products and orders first.
require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Cart = require("../models/Cart");

const sizes = (p) => [
  { ml: 30, price: Math.round((p * 0.6) / 10) * 10 },
  { ml: 50, price: p },
  { ml: 100, price: Math.round((p * 1.7) / 10) * 10 }
];
const P = (slug, name, category, tint, bottle, price, top, heart, base) => ({
  slug, name, category, description: name + " eau de parfum, made in the Philippines.",
  notes: { top, heart, base }, colors: { tint, bottle }, sizes: sizes(price), stock: 30
});

(async () => {
  const adminName = process.env.ADMIN_NAME;
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const demoPassword = process.env.DEMO_PASSWORD;
  if (!adminName || !adminEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail) ||
      typeof adminPassword !== "string" || adminPassword.length < 12 ||
      typeof demoPassword !== "string" || demoPassword.length < 12) {
    throw new Error("Before seeding, set ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, and DEMO_PASSWORD (both passwords need 12+ characters).");
  }
  await connectDB(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/samyo");
  await Promise.all([User.deleteMany({}), Product.deleteMany({}), Order.deleteMany({}), Cart.deleteMany({})]);

  const products = await Product.insertMany([
    P("sampaguita", "Sampaguita", "floral", "#F7F3FF", "#CBB8F0", 1890, "Jasmine", "Orange blossom", "Musk"),
    P("dalandan", "Dalandan", "fresh", "#FFE9C2", "#FF9F1C", 1490, "Local orange", "Lemongrass", "Cedar"),
    P("ylang", "Ylang", "floral", "#FFF3B8", "#E8C43A", 1990, "Bergamot", "Ylang-ylang", "Vanilla"),
    P("barako", "Barako", "woody", "#E7D3C0", "#7A4B2A", 2190, "Coffee", "Tobacco leaf", "Sandalwood"),
    P("niyog", "Niyog", "sweet", "#E2F4EA", "#6CC5A0", 1590, "Coconut milk", "Pandan", "Tonka bean"),
    P("kalachuchi", "Kalachuchi", "sweet", "#FFD9E4", "#EE7FA2", 1790, "Pear", "Frangipani", "Amber")
  ]);
  const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));

  const [demo] = await User.insertMany([
    { name: "Demo Customer", email: "demo@samyo.ph", passwordHash: bcrypt.hashSync(demoPassword, 12), role: "customer" },
    { name: adminName, email: adminEmail.toLowerCase(), passwordHash: bcrypt.hashSync(adminPassword, 12), role: "admin" }
  ]);

  const shipping = { fullName: "Demo Customer", mobile: "09171234567", street: "123 Sample St, Brgy. Pinyahan", city: "Quezon City", province: "Metro Manila" };
  const line = (slug, ml, qty) => {
    const p = bySlug[slug];
    return { product: p._id, name: p.name, sizeMl: ml, unitPrice: p.sizes.find((s) => s.ml === ml).price, qty };
  };
  const make = (orderNumber, items, status, method, payStatus) => {
    const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
    const deliveryFee = subtotal >= 1500 ? 0 : 99;
    return { orderNumber, user: demo._id, items, shipping, payment: { method, status: payStatus }, subtotal, deliveryFee, total: subtotal + deliveryFee, status };
  };
  await Order.insertMany([
    make("SMY-1042", [line("dalandan", 50, 1)], "preparing", "gcash", "paid"),
    make("SMY-0986", [line("sampaguita", 50, 2)], "delivered", "cod", "paid")
  ]);

  console.log("Seeded: 2 users, " + products.length + " products, 2 orders");
  console.log("Customer: demo@samyo.ph   Admin: " + adminEmail);
  console.log("Use DEMO_PASSWORD and ADMIN_PASSWORD from your local environment to sign in.");
  await mongoose.disconnect();
})().catch((err) => { console.error(err.message); process.exit(1); });
