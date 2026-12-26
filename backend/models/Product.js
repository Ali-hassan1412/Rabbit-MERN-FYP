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
    },
    category: {
      type: String,
      required: true,
    },
    brand: {
      type: String,
    },
    sizes: {
      type: [String],
      required: true,
    },
    colors: {
      type: [String],
      required: true,
    },
    collections: {
      type: String,
      required: true,
    },
    material: {
      type: String,
    },
    gender: {
      type: String,
      enum: ["Men", "Women", "Unisex"],
    },
    images: [
      {
        url: {
          type: String,
          required: true,
        },
        altText: {
          type: String,
        },
      },
    ],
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
