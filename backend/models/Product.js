const mongoose = require("mongoose");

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
});

module.exports = mongoose.model("Product", productSchema);
