const mongoose = require("mongoose");

const variantSchema = new mongoose.Schema(
  {
    size: {
      type: String,
      required: true,
      trim: true,
    },
    color: {
      type: String,
      required: true,
      trim: true,
    },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Variant stock cannot be negative."],
      validate: {
        validator: Number.isSafeInteger,
        message: "Variant stock must be a non-negative whole number.",
      },
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0, "Price cannot be negative."],
      validate: {
        validator: Number.isFinite,
        message: "Price must be a valid number.",
      },
    },
    discountPrice: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          return (
            value == null ||
            (Number.isFinite(value) && value > 0 && value < this.price)
          );
        },
        message:
          "Discount price must be greater than zero and less than the original price.",
      },
    },
    countInStock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Stock cannot be negative."],
      validate: {
        validator: Number.isSafeInteger,
        message: "Stock must be a non-negative whole number.",
      },
    },

    // Inventory management mode
    inventoryMode: {
      type: String,
      enum: ["legacy", "variant"],
      default: "legacy",
    },

    // Size and color based inventory
    variants: {
      type: [variantSchema],
      default: [],
    },

    sku: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: ["Top Wear", "Bottom Wear"],
    },
    brand: {
      type: String,
    },
    sizes: {
      type: [{ type: String, trim: true }],
      required: true,
      validate: {
        validator: (values) =>
          Array.isArray(values) &&
          values.length > 0 &&
          values.every(
            (value) => typeof value === "string" && value.trim() !== "",
          ) &&
          new Set(values).size === values.length,
        message: "Please provide at least one valid size without duplicates.",
      },
    },
    colors: {
      type: [{ type: String, trim: true }],
      required: true,
      validate: {
        validator: (values) =>
          Array.isArray(values) &&
          values.length > 0 &&
          values.every(
            (value) => typeof value === "string" && value.trim() !== "",
          ) &&
          new Set(values).size === values.length,
        message: "Please provide at least one valid color without duplicates.",
      },
    },
    collections: {
      type: String,
      required: true,
      trim: true,
    },
    material: {
      type: String,
    },
    gender: {
      type: String,
      required: true,
      enum: ["Men", "Women", "Unisex"],
    },
    images: {
      type: [
        {
          url: {
            type: String,
            required: true,
            trim: true,
            validate: {
              validator: (value) => {
                try {
                  const url = new URL(value);
                  return ["http:", "https:"].includes(url.protocol);
                } catch {
                  return false;
                }
              },
              message: "Please provide a valid image URL.",
            },
          },
          altText: {
            type: String,
            trim: true,
          },
        },
      ],
      validate: {
        validator: (images) => Array.isArray(images) && images.length > 0,
        message: "At least one product image is required.",
      },
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    rating: {
      type: Number,
      default: 0,
    },
    numReviews: {
      type: Number,
      default: 0,
    },
    tags: [String],
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    metaTitle: {
      type: String,
    },
    metaDescription: {
      type: String,
    },
    metaKeywords: {
      type: String,
    },
    dimensions: {
      length: Number,
      width: Number,
      height: Number,
    },
    weight: Number,
  },
  { timestamps: true },
);

productSchema.pre("validate", function () {
  // Validate discount price
  if (
    this.discountPrice != null &&
    (!Number.isFinite(this.discountPrice) ||
      this.discountPrice <= 0 ||
      this.discountPrice >= this.price)
  ) {
    this.invalidate(
      "discountPrice",
      "Discount price must be greater than zero and less than the original price.",
    );
  }

  // Preserve existing products until inventory migration
  if (this.inventoryMode !== "variant") {
    if (this.variants?.length > 0) {
      this.invalidate(
        "variants",
        "Variant inventory requires variant inventory mode.",
      );
    }

    return;
  }

  // Variant-managed products must contain inventory records
  if (!Array.isArray(this.variants) || this.variants.length === 0) {
    this.invalidate(
      "variants",
      "Please provide at least one inventory variant.",
    );

    return;
  }

  const combinations = new Set();
  let totalStock = 0;

  for (const variant of this.variants) {
    // Validate size and color against product options
    if (!this.sizes?.includes(variant.size)) {
      this.invalidate("variants", `Invalid variant size: ${variant.size}`);
    }

    if (!this.colors?.includes(variant.color)) {
      this.invalidate("variants", `Invalid variant color: ${variant.color}`);
    }

    // Prevent duplicate size and color combinations
    const key = JSON.stringify([variant.size, variant.color]);

    if (combinations.has(key)) {
      this.invalidate(
        "variants",
        `Duplicate variant: ${variant.size} / ${variant.color}`,
      );
    }

    combinations.add(key);

    // Validate variant quantity
    if (!Number.isSafeInteger(variant.stock) || variant.stock < 0) {
      this.invalidate(
        "variants",
        "Variant stock must be a non-negative whole number.",
      );
    } else {
      totalStock += variant.stock;
    }
  }

  // Synchronize overall product stock
  this.countInStock = totalStock;
});

module.exports = mongoose.model("Product", productSchema);
