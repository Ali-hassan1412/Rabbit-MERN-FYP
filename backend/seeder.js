const mongoose = require("mongoose");
const dotenv = require("dotenv");
const Product = require("./models/Product");
const User = require("./models/User");
const Cart = require("./models/Cart");
const products = require("./data/products");

dotenv.config();

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const databaseName = mongoose.connection.name;

    console.log("Connected database:", databaseName);

    // Prevent accidental production data deletion
    if (databaseName !== "rabbit_dev") {
      throw new Error("Seeding blocked. Only rabbit_dev is allowed.");
    }

    // Clear existing development data
    await Product.deleteMany({});
    await User.deleteMany({});
    await Cart.deleteMany({});

    // Create development admin
    const createdUser = await User.create({
      name: "Admin User",
      email: "admin@example.com",
      password: "123456",
      role: "admin",
    });

    const sampleProducts = products.map((product) => ({
      ...product,
      user: createdUser._id,
    }));

    await Product.insertMany(sampleProducts);

    console.log("Development data seeded successfully!");
    console.log("Products inserted:", sampleProducts.length);
  } catch (error) {
    console.error("Seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedData();
