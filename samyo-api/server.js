require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const { assertJwtConfig } = require("./config/jwt");

assertJwtConfig();

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/samyo";

app.use(cors());
app.use(express.json());

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));

// Serve the front end so http://localhost:3000/login.html works.
app.use(express.static(path.join(__dirname, "..", "samyo-frontend")));
app.use("/api", (req, res) => res.status(404).json({ error: "Not found" }));

// Central error handler: turns database errors into clean JSON.
app.use((err, req, res, next) => {
  if (err.name === "ValidationError") return res.status(400).json({ error: Object.values(err.errors).map((e) => e.message).join(" ") });
  if (err.name === "CastError") return res.status(400).json({ error: "Invalid value for " + err.path });
  if (err.code === 11000) return res.status(409).json({ error: "Duplicate value: " + Object.keys(err.keyValue || {}).join(", ") });
  console.error(err);
  res.status(500).json({ error: "Server error" });
});

connectDB(MONGODB_URI)
  .then(() => app.listen(PORT, () => console.log("Samyo running at http://localhost:" + PORT)))
  .catch((err) => { console.error("Could not connect to MongoDB:", err.message); process.exit(1); });
