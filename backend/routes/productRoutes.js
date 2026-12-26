const express = require("express");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const { getEffectivePrice } = require("../utils/productPricing");
const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();

const isValidPriceInput = (value) => {
  return (
    (typeof value === "number" ||
      (typeof value === "string" && value.trim() !== "")) &&
    Number.isFinite(Number(value))
  );
};

const validatePricingInput = (req, res, next) => {
  const { price, discountPrice } = req.body;

  if (price !== undefined && !isValidPriceInput(price)) {
    return res.status(400).json({
      code: "PRODUCT_VALIDATION_ERROR",
      message: "Price must be a valid number.",
    });
  }

  if (
    discountPrice !== undefined &&
    discountPrice !== null &&
    !isValidPriceInput(discountPrice)
  ) {
    return res.status(400).json({
      code: "PRODUCT_VALIDATION_ERROR",
      message: "Discount price must be a valid number.",
    });
  }

  next();
};

const handleProductError = (error, res) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      code: "PRODUCT_VALIDATION_ERROR",
      message: Object.values(error.errors)
        .map((item) => item.message)
        .join(" "),
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      code: "DUPLICATE_SKU",
      message: "A product with this SKU already exists.",
    });
  }

  console.error("Product operation error:", error);

  return res.status(500).json({
    message: "Unable to complete product operation.",
  });
};

// Validate product IDs before executing product routes
router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({
      code: "INVALID_PRODUCT_ID",
      message: "Invalid product ID.",
    });
  }

  next();
});

// Create Product - @route POST /api/products
// @desc Create a new Product
// @access Private/Admin
router.post("/", protect, admin, validatePricingInput, async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      countInStock,
      category,
      brand,
      sizes,
      colors,
      collections,
      material,
      gender,
      images,
      isFeatured,
      isPublished,
      tags,
      dimensions,
      weight,
      sku,
    } = req.body;

    const product = new Product({
      name,
      description,
      price,
      discountPrice,
      countInStock,
      category,
      brand,
      sizes,
      colors,
      collections,
      material,
      gender,
      images,
      isFeatured,
      isPublished,
      tags,
      dimensions,
      weight,
      sku,
      user: req.user._id, // Reference to the admin user who created it
    });

    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
  } catch (error) {
    return handleProductError(error, res);
  }
});

// Update the product - @route PUT /api/products/:id
// @desc Update an existing product ID
// @access Private/Admin
router.put("/:id", protect, admin, validatePricingInput, async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      countInStock,
      category,
      brand,
      sizes,
      colors,
      collections,
      material,
      gender,
      images,
      isFeatured,
      isPublished,
      tags,
      dimensions,
      weight,
      sku,
    } = req.body;

    // Find the product by ID
    const product = await Product.findById(req.params.id);

    if (product) {
      // Update product fields
      product.name = name ?? product.name;
      product.description = description ?? product.description;
      product.price = price ?? product.price;

      product.discountPrice =
        discountPrice !== undefined ? discountPrice : product.discountPrice;

      product.countInStock = countInStock ?? product.countInStock;
      product.category = category ?? product.category;
      product.brand = brand ?? product.brand;
      product.sizes = sizes ?? product.sizes;
      product.colors = colors ?? product.colors;
      product.collections = collections ?? product.collections;
      product.material = material ?? product.material;
      product.gender = gender ?? product.gender;
      product.images = images ?? product.images;
      product.isFeatured = isFeatured ?? product.isFeatured;
      product.isPublished = isPublished ?? product.isPublished;
      product.tags = tags ?? product.tags;
      product.dimensions = dimensions ?? product.dimensions;
      product.weight = weight ?? product.weight;
      product.sku = sku ?? product.sku;

      // save the updated product
      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404).json({ message: "Product not found" });
    }
  } catch (error) {
    return handleProductError(error, res);
  }
});

// Delete the product - @route DELETE /api/products/:id
// @desc Delete a product by ID
// @access Private/Admin
router.delete("/:id", protect, admin, async (req, res) => {
  try {
    // Find the product by ID
    const product = await Product.findById(req.params.id);

    if (product) {
      // Remove the product from DB
      await product.deleteOne();
      res.json({ message: "Product removed" });
    } else {
      res.status(404).json({ message: "Product not found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// Get All or Filter Products -  @route GET /api/products
// @desc Get all products with optional query filters
// @access Public
router.get("/", async (req, res) => {
  try {
    const {
      collection,
      size,
      color,
      gender,
      minPrice,
      maxPrice,
      sortBy,
      search,
      category,
      material,
      brand,
      limit,
    } = req.query;

    let query = { isPublished: true };

    // Filter logic
    if (collection && collection.toLocaleLowerCase() !== "all") {
      query.collections = collection;
    }

    if (category && category.toLocaleLowerCase() !== "all") {
      query.category = category;
    }

    if (material) {
      query.material = { $in: material.split(",") };
    }

    if (brand) {
      query.brand = { $in: brand.split(",") };
    }
    if (size) {
      query.sizes = { $in: size.split(",") };
    }

    if (color) {
      query.colors = { $in: [color] };
    }

    if (gender) {
      query.gender = gender;
    }

    const minimumPrice = minPrice !== undefined ? Number(minPrice) : 0;

    const maximumPrice = maxPrice !== undefined ? Number(maxPrice) : Infinity;

    if (
      !Number.isFinite(minimumPrice) ||
      minimumPrice < 0 ||
      (maxPrice !== undefined && !Number.isFinite(maximumPrice)) ||
      maximumPrice < minimumPrice
    ) {
      return res.status(400).json({
        code: "INVALID_PRICE_FILTER",
        message: "Invalid price range.",
      });
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    // Fetch published products matching non-price filters
    let products = await Product.find(query).lean();

    // Apply effective selling price filters
    products = products.filter((product) => {
      const effectivePrice = getEffectivePrice(product);

      return effectivePrice >= minimumPrice && effectivePrice <= maximumPrice;
    });

    // Sort by effective selling price or popularity
    switch (sortBy) {
      case "priceAsc":
        products.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
        break;

      case "priceDesc":
        products.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
        break;

      case "popularity":
        products.sort((a, b) => (b.rating || 0) - (a.rating || 0));
        break;

      default:
        break;
    }

    // Apply limit after filtering and sorting
    const productLimit = Number(limit);

    if (Number.isSafeInteger(productLimit) && productLimit > 0) {
      products = products.slice(0, productLimit);
    }

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// Best Seller - @route GET /api/products/best-seller
// @desc Retrieve the product with highest rating
// @access Public
router.get("/best-seller", async (req, res) => {
  try {
    const bestSeller = await Product.findOne({
      isPublished: true,
    }).sort({ rating: -1 });

    if (bestSeller) {
      res.json(bestSeller);
    } else {
      res.status(404).json({ message: "No best seller found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// New Arrival - @route GET /api/products/new-arrivals
// @desc Retrieve latest 8 products - Creation Date
// @access Public
router.get("/new-arrivals", async (req, res) => {
  try {
    // Fetch latest 8 products
    const newArrivals = await Product.find({
      isPublished: true,
    })
      .sort({ createdAt: -1 })
      .limit(8);
    res.json(newArrivals);
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// Featured Products - @route GET /api/products/featured
// @desc Retrieve published featured products
// @access Public
router.get("/featured", async (req, res) => {
  try {
    const featuredProducts = await Product.find({
      isFeatured: true,
      isPublished: true,
    })
      .sort({ createdAt: -1 })
      .limit(8);

    res.json(featuredProducts);
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// Single Product - @route GET /api/products/:id
// @desc Get a single product by ID
// @access Public
router.get("/:id", async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      isPublished: true,
    });
    if (product) {
      res.json(product);
    } else {
      res.status(404).json({ message: "Product not found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

// Similar Products @route GET /api/products/similar/:id
// @desc Retrieve similar products based on the current product's gender and category
// @access Public
router.get("/similar/:id", async (req, res) => {
  const { id } = req.params;

  try {
    const product = await Product.findOne({
      _id: id,
      isPublished: true,
    });

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const similarProducts = await Product.find({
      _id: { $ne: id }, // Exclude the current product ID
      gender: product.gender,
      category: product.category,
      isPublished: true,
    }).limit(4);

    res.json(similarProducts);
  } catch (error) {
    console.error(error);
    res.status(500).send("Server Error");
  }
});

module.exports = router;
