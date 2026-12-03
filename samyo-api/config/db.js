const mongoose = require("mongoose");

// Connects to MongoDB. The database ("samyo") is created automatically on first write.
async function connectDB(uri) {
  await mongoose.connect(uri);
  console.log("MongoDB connected: database '" + mongoose.connection.name + "'");
}

module.exports = connectDB;
