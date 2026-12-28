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

const validateProductInput = (req, res, next) => {
  const invalid = (message) =>
    res.status(400).json({
      code: "PRODUCT_VALIDATION_ERROR",
      message,
    });

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return invalid("Invalid product data.");
  }

  const {
    price,
    discountPrice,
    countInStock,
    inventoryMode,
    variants,
    sizes,
    colors,
    images,
    gender,
    category,
    isFeatured,
    isPublished,
    tags,
    dimensions,
    weight,
  } = req.body;

  // Validate required text fields
  const requiredTextFields = [
    "name",
    "description",
    "sku",
    "category",
    "collections",
    "gender",
  ];

  for (const field of requiredTextFields) {
    const value = req.body[field];

    if (
      (req.method === "POST" || value !== undefined) &&
      (typeof value !== "string" || value.trim() === "")
    ) {
      return invalid(`${field} is required and must be valid text.`);
    }
  }

  // Validate optional text fields
  for (const field of ["brand", "material"]) {
    const value = req.body[field];

    if (value !== undefined && typeof value !== "string") {
      return invalid(`${field} must be valid text.`);
    }
  }

  // Validate pricing
  if (
    (req.method === "POST" || price !== undefined) &&
    (!isValidPriceInput(price) || Number(price) < 0)
  ) {
    return invalid("Price must be a valid non-negative number.");
  }

  if (
    discountPrice !== undefined &&
    discountPrice !== null &&
    !isValidPriceInput(discountPrice)
  ) {
    return invalid("Discount price must be a valid number.");
  }

  // Validate stock
  if (
    countInStock !== undefined &&
    (!isValidPriceInput(countInStock) ||
      !Number.isSafeInteger(Number(countInStock)) ||
      Number(countInStock) < 0)
  ) {
    return invalid("Stock must be a non-negative whole number.");
  }

  // Validate variant inventory input before Mongoose casting.
  if (
    inventoryMode !== undefined &&
    !["legacy", "variant"].includes(inventoryMode)
  ) {
    return invalid("Invalid inventory mode.");
  }

  if (variants !== undefined) {
    if (!Array.isArray(variants)) {
      return invalid("Variants must be an array.");
    }

    const combinations = new Set();
    let totalStock = 0;
    for (const variant of variants) {
      if (
        !variant ||
        typeof variant !== "object" ||
        Array.isArray(variant) ||
        typeof variant.size !== "string" ||
        !variant.size.trim() ||
        typeof variant.color !== "string" ||
        !variant.color.trim() ||
        !isValidPriceInput(variant.stock) ||
        !Number.isSafeInteger(Number(variant.stock)) ||
        Number(variant.stock) < 0
      ) {
        return invalid(
          "Each variant requires a valid size, color and non-negative whole stock quantity.",
        );
      }
      const key = JSON.stringify([variant.size.trim(), variant.color.trim()]);
      if (combinations.has(key))
        return invalid("Duplicate size and color variant.");
      combinations.add(key);
      totalStock += Number(variant.stock);
      if (!Number.isSafeInteger(totalStock))
        return invalid("Total variant stock is too large.");
    }
  }

  // Validate category
  if (
    category !== undefined &&
    !["Top Wear", "Bottom Wear"].includes(category)
  ) {
    return invalid("Invalid product category.");
  }

  // Validate gender
  if (gender !== undefined && !["Men", "Women", "Unisex"].includes(gender)) {
    return invalid("Invalid product gender.");
  }

  // Validate sizes and colors
  const isValidVariantArray = (values) =>
    Array.isArray(values) &&
    values.length > 0 &&
    values.every((value) => typeof value === "string" && value.trim() !== "") &&
    new Set(values.map((value) => value.trim())).size === values.length;

  if (
    (req.method === "POST" || sizes !== undefined) &&
    !isValidVariantArray(sizes)
  ) {
    return invalid(
      "Please provide at least one valid size without duplicates.",
    );
  }

  if (
    (req.method === "POST" || colors !== undefined) &&
    !isValidVariantArray(colors)
  ) {
    return invalid(
      "Please provide at least one valid color without duplicates.",
    );
  }

  // Validate product images
  if (req.method === "POST" || images !== undefined) {
    if (!Array.isArray(images) || images.length === 0) {
      return invalid("At least one product image is required.");
    }

    for (const image of images) {
      if (
        !image ||
        typeof image !== "object" ||
        Array.isArray(image) ||
        typeof image.url !== "string"
      ) {
        return invalid("Invalid product image.");
      }

      try {
        const url = new URL(image.url.trim());

        if (!["http:", "https:"].includes(url.protocol)) {
          return invalid("Please provide a valid image URL.");
        }
      } catch {
        return invalid("Please provide a valid image URL.");
      }

      if (image.altText !== undefined && typeof image.altText !== "string") {
        return invalid("Image alt text must be valid text.");
      }
    }
  }

  // Validate product visibility
  if (isFeatured !== undefined && typeof isFeatured !== "boolean") {
    return invalid("Featured status must be true or false.");
  }

  if (isPublished !== undefined && typeof isPublished !== "boolean") {
    return invalid("Published status must be true or false.");
  }

  // Validate optional tags
  if (
    tags !== undefined &&
    (!Array.isArray(tags) ||
      !tags.every((tag) => typeof tag === "string" && tag.trim() !== ""))
  ) {
    return invalid("Tags must be an array of valid text values.");
  }

  // Validate optional dimensions
  if (dimensions !== undefined) {
    if (
      !dimensions ||
      typeof dimensions !== "object" ||
      Array.isArray(dimensions)
    ) {
      return invalid("Invalid product dimensions.");
    }

    for (const field of ["length", "width", "height"]) {
      const value = dimensions[field];

      if (
        value !== undefined &&
        (!isValidPriceInput(value) || Number(value) < 0)
      ) {
        return invalid(`Invalid product ${field}.`);
      }
    }
  }

  // Validate optional weight
  if (
    weight !== undefined &&
    (!isValidPriceInput(weight) || Number(weight) < 0)
  ) {
    return invalid("Weight must be a valid non-negative number.");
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
router.post("/", protect, admin, validateProductInput, async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      countInStock,
      inventoryMode,
      variants,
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
      inventoryMode: inventoryMode ?? "variant",
      variants,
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
router.put("/:id", protect, admin, validateProductInput, async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      discountPrice,
      countInStock,
      inventoryMode,
      variants,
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

      // Allow explicit conversion in either direction.
      const previousMode = product.inventoryMode || "legacy";
      const nextMode = inventoryMode ?? previousMode;

      if (nextMode === "legacy") {
        if (variants?.length) {
          return res.status(400).json({
            code: "PRODUCT_VALIDATION_ERROR",
            message: "Legacy inventory cannot contain variant records.",
          });
        }
        // Preserve the current total when converting to shared stock.
        product.countInStock =
          previousMode === "variant"
            ? product.countInStock
            : (countInStock ?? product.countInStock);
        product.variants = [];
      } else {
        if (previousMode === "legacy" && !variants?.length) {
          return res.status(400).json({
            code: "PRODUCT_VALIDATION_ERROR",
            message:
              "Allocate stock to size and color variants before converting.",
          });
        }
        if (variants !== undefined) product.variants = variants;
        // Product validation calculates countInStock from variants.
      }
      product.inventoryMode = nextMode;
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

// Dynamic Price Range - @route GET /api/products/price-range
// @desc Get the highest effective price of published products
// @access Public
router.get("/price-range", async (req, res) => {
  try {
    const products = await Product.find({
      isPublished: true,
    })
      .select("price discountPrice -_id")
      .lean();

    const maxPrice = products.reduce(
      (highest, product) => Math.max(highest, getEffectivePrice(product)),
      0,
    );

    res.json({
      minPrice: 0,
      maxPrice: Math.ceil(maxPrice),
    });
  } catch (error) {
    console.error("Price range error:", error);

    res.status(500).json({
      message: "Unable to retrieve product price range.",
    });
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
