const express = require("express");
const mongoose = require("mongoose");
const {
  isValidProductVariant,
  isVariantInventory,
  getAvailableStock,
  getInventoryKey,
} = require("../utils/productValidation");
const Checkout = require("../models/Checkout");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const { getEffectivePrice } = require("../utils/productPricing");
const Order = require("../models/Order");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Create controlled checkout errors
const createCheckoutError = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

// Validate product quantity
const isValidQuantity = (quantity, allowZero = false) => {
  return Number.isSafeInteger(quantity) && quantity >= (allowZero ? 0 : 1);
};

// Compare cart and checkout items regardless of their order
const getCartSignature = (items) => {
  return JSON.stringify(
    items
      .map((item) =>
        JSON.stringify([
          item.productId.toString().toLowerCase(),
          item.size,
          item.color,
          item.quantity,
        ]),
      )
      .sort(),
  );
};

const hasMatchingCartItems = (cartItems, checkoutItems) => {
  return getCartSignature(cartItems) === getCartSignature(checkoutItems);
};

const getPriceSignature = (items) => {
  return JSON.stringify(
    items
      .map((item) =>
        JSON.stringify([
          item.productId.toString().toLowerCase(),
          item.size,
          item.color,
          item.quantity,
          item.price,
        ]),
      )
      .sort(),
  );
};

const hasMatchingPrices = (firstItems, secondItems) => {
  return getPriceSignature(firstItems) === getPriceSignature(secondItems);
};

// @route POST /api/checkout
// @desc Create a new checkout session
// @access Private
router.post("/", protect, async (req, res) => {
  const { checkoutItems, shippingAddress, paymentMethod } = req.body;
  if (paymentMethod !== "COD") {
    return res.status(400).json({
      message: "Only Cash on Delivery is currently available.",
    });
  }

  if (!Array.isArray(checkoutItems) || checkoutItems.length === 0) {
    return res.status(400).json({ message: "No items in checkout" });
  }

  try {
    // Create a new checkout session
    const validatedItems = [];
    const productQuantities = new Map();
    let totalPrice = 0;

    for (const item of checkoutItems) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !mongoose.isObjectIdOrHexString(item.productId)
      ) {
        return res.status(400).json({
          code: "INVALID_PRODUCT_ID",
          message: "Invalid product ID.",
        });
      }

      if (!isValidQuantity(item.quantity)) {
        return res.status(400).json({
          code: "INVALID_QUANTITY",
          message: "Quantity must be a positive whole number.",
        });
      }

      const product = await Product.findOne({
        _id: item.productId,
        isPublished: true,
      });

      if (!product) {
        return res.status(400).json({
          code: "PRODUCT_UNAVAILABLE",
          message: `${item.name || "A product"} is no longer available. Please update your cart.`,
        });
      }

      // Validate selected size and color
      if (!isValidProductVariant(product, item.size, item.color)) {
        return res.status(400).json({
          code: "INVALID_VARIANT",
          message: `The selected size or color for ${product.name} is no longer available.`,
        });
      }

      // Calculate combined quantity across all variants
      const inventoryKey = getInventoryKey(product, item.size, item.color);

      const existingQuantity = productQuantities.get(inventoryKey) || 0;

      const requestedQuantity = existingQuantity + item.quantity;

      // Prevent combined quantity overflow
      if (!isValidQuantity(requestedQuantity)) {
        return res.status(400).json({
          code: "INVALID_QUANTITY",
          message: "The combined quantity exceeds the allowed range.",
        });
      }

      // Validate available product stock
      if (
        requestedQuantity > getAvailableStock(product, item.size, item.color)
      ) {
        return res.status(400).json({
          code: "INSUFFICIENT_STOCK",
          message: `Insufficient stock for ${product.name}. Please update your cart.`,
          availableQuantity: getAvailableStock(product, item.size, item.color),
        });
      }

      // Store combined product quantity
      productQuantities.set(inventoryKey, requestedQuantity);

      const price = getEffectivePrice(product);

      validatedItems.push({
        productId: product._id,
        name: product.name,
        image:
          product.images[0]?.url ||
          "https://placehold.co/500x500?text=Product+Image",
        price,
        size: item.size,
        color: item.color,
        quantity: item.quantity,
      });

      totalPrice += price * item.quantity;
    }

    // Verify that checkout items match the customer's current cart
    const cart = await Cart.findOne({
      user: req.user._id,
    });

    if (
      !cart ||
      !cart.products.length ||
      !hasMatchingCartItems(cart.products, validatedItems)
    ) {
      return res.status(409).json({
        code: "CART_CHANGED",
        message:
          "Your cart has changed. Please review your cart and try again.",
      });
    }

    // Verify that the customer has reviewed the current prices
    if (
      !hasMatchingPrices(cart.products, validatedItems) ||
      !hasMatchingPrices(checkoutItems, validatedItems)
    ) {
      return res.status(409).json({
        code: "PRICE_CHANGED",
        message:
          "Product prices have changed. Please review your updated cart and try again.",
      });
    }

    // Create a new checkout session
    const newCheckout = await Checkout.create({
      cartId: cart._id,
      user: req.user._id,
      checkoutItems: validatedItems,
      shippingAddress,
      paymentMethod,
      totalPrice: Number(totalPrice.toFixed(2)),
      paymentStatus: "pending",
      isPaid: false,
    });
    res.status(201).json(newCheckout);
  } catch (error) {
    console.error("Error Creating checkout session:", error);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route PUT /api/checkout/:id/pay
// @desc Update checkout to mark as paid after successful payment
// @access Private
// router.put("/:id/pay", protect, async (req, res) => {
//   const { paymentStatus, paymentDetails } = req.body;

//   try {
//     const checkout = await Checkout.findOne({
//       _id: req.params.id,
//       user: req.user._id,
//     });

//     if (!checkout) {
//       return res.status(404).json({ message: "Checkout not found" });
//     }

//     if (paymentStatus === "paid") {
//       checkout.isPaid = true;
//       checkout.paymentStatus = paymentStatus;
//       checkout.paymentDetails = paymentDetails;
//       checkout.paidAt = Date.now();
//       await checkout.save();

//       res.status(200).json(checkout);
//     } else {
//       res.status(400).json({ message: "Invalid Payment Status" });
//     }
//   } catch (error) {
//     console.error(error);
//     res.status(500).json({ message: "Server Error" });
//   }
// });
router.put("/:id/pay", protect, async (req, res) => {
  return res.status(403).json({
    message: "Online payments are currently unavailable.",
  });
});

// @route POST /api/checkout/:id/finalize
// @desc Finalize checkout and convert to an order after payment confirmation
// @access Private
router.post("/:id/finalize", protect, async (req, res) => {
  let session;

  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).json({
        code: "INVALID_CHECKOUT_ID",
        message: "Invalid checkout ID.",
      });
    }

    session = await mongoose.startSession();

    let finalOrder;
    let alreadyFinalized = false;

    await session.withTransaction(async () => {
      finalOrder = null;
      alreadyFinalized = false;

      // Find checkout belonging to the logged-in user
      const checkout = await Checkout.findOne({
        _id: req.params.id,
        user: req.user._id,
      }).session(session);

      if (!checkout) {
        throw createCheckoutError(
          404,
          "CHECKOUT_NOT_FOUND",
          "Checkout not found.",
        );
      }

      // Safely return the existing order on repeated requests
      if (checkout.isFinalized) {
        const existingOrder = await Order.findOne({
          checkoutId: checkout._id,
          user: req.user._id,
        }).session(session);

        if (!existingOrder) {
          throw createCheckoutError(
            400,
            "CHECKOUT_ALREADY_FINALIZED",
            "Checkout already finalized.",
          );
        }

        finalOrder = existingOrder;
        alreadyFinalized = true;
        return;
      }

      // Only Cash on Delivery is currently supported
      if (checkout.paymentMethod !== "COD") {
        throw createCheckoutError(
          400,
          "INVALID_PAYMENT_METHOD",
          "Only Cash on Delivery is currently available.",
        );
      }

      if (!checkout.checkoutItems.length) {
        throw createCheckoutError(
          400,
          "EMPTY_CHECKOUT",
          "Checkout contains no products.",
        );
      }

      const productQuantities = new Map();

      // Revalidate every checkout item
      for (const item of checkout.checkoutItems) {
        if (!isValidQuantity(item.quantity)) {
          throw createCheckoutError(
            400,
            "INVALID_QUANTITY",
            "Invalid product quantity.",
          );
        }

        const product = await Product.findOne({
          _id: item.productId,
          isPublished: true,
        }).session(session);

        if (!product) {
          throw createCheckoutError(
            400,
            "PRODUCT_UNAVAILABLE",
            `${item.name} is no longer available. Please update your cart.`,
          );
        }

        if (!isValidProductVariant(product, item.size, item.color)) {
          throw createCheckoutError(
            400,
            "INVALID_VARIANT",
            `The selected size or color for ${product.name} is no longer available.`,
          );
        }

        const inventoryKey = getInventoryKey(product, item.size, item.color);

        const existingQuantity =
          productQuantities.get(inventoryKey)?.quantity || 0;

        const requestedQuantity = existingQuantity + item.quantity;

        if (!isValidQuantity(requestedQuantity)) {
          throw createCheckoutError(
            400,
            "INVALID_QUANTITY",
            "The combined quantity exceeds the allowed range.",
          );
        }

        if (
          requestedQuantity > getAvailableStock(product, item.size, item.color)
        ) {
          throw createCheckoutError(
            400,
            "INSUFFICIENT_STOCK",
            `Insufficient stock for ${product.name}. Please update your cart.`,
          );
        }

        const effectivePrice = getEffectivePrice(product);

        if (item.price !== effectivePrice) {
          throw createCheckoutError(
            409,
            "PRICE_CHANGED",
            `The price of ${product.name} has changed. Please review your updated cart.`,
          );
        }

        productQuantities.set(inventoryKey, {
          quantity: requestedQuantity,
          name: product.name,
          productId: product._id,
          size: item.size,
          color: item.color,
          inventoryMode: isVariantInventory(product) ? "variant" : "legacy",
        });
      }

      // Ensure the original cart still exists and remains unchanged
      const cart = checkout.cartId
        ? await Cart.findOne({
            _id: checkout.cartId,
            user: checkout.user,
          }).session(session)
        : null;

      if (
        !cart ||
        !cart.products.length ||
        !hasMatchingCartItems(cart.products, checkout.checkoutItems)
      ) {
        throw createCheckoutError(
          409,
          "CART_CHANGED",
          "Your cart has changed. Please review your cart and try again.",
        );
      }

      // Verify that cart prices still match checkout prices
      if (!hasMatchingPrices(cart.products, checkout.checkoutItems)) {
        throw createCheckoutError(
          409,
          "PRICE_CHANGED",
          "Your cart prices have changed. Please review your cart and try again.",
        );
      }

      // Verify checkout total before creating the order
      const verifiedTotal = Number(
        checkout.checkoutItems
          .reduce((total, item) => total + item.price * item.quantity, 0)
          .toFixed(2),
      );

      if (checkout.totalPrice !== verifiedTotal) {
        throw createCheckoutError(
          409,
          "PRICE_CHANGED",
          "Your checkout total has changed. Please review your cart and try again.",
        );
      }

      // Deduct stock atomically for each inventory bucket.
      for (const productData of productQuantities.values()) {
        const { productId, quantity, size, color, inventoryMode } = productData;
        const filter = {
          _id: productId,
          isPublished: true,
          countInStock: { $gte: quantity },
          inventoryMode:
            inventoryMode === "variant" ? "variant" : { $in: ["legacy", null] },
        };
        const increments = { countInStock: -quantity };

        if (inventoryMode === "variant") {
          filter.variants = {
            $elemMatch: { size, color, stock: { $gte: quantity } },
          };
          increments["variants.$.stock"] = -quantity;
        }

        const result = await Product.updateOne(
          filter,
          { $inc: increments },
          { session },
        );
        if (result.modifiedCount !== 1) {
          throw createCheckoutError(
            400,
            "INSUFFICIENT_STOCK",
            `Insufficient stock for ${productData.name}. Please update your cart.`,
          );
        }
      }

      const orderItems = checkout.checkoutItems.map((item) => {
        const variantKey = JSON.stringify([
          item.productId.toString(),
          item.size,
          item.color,
        ]);
        const legacyKey = JSON.stringify([item.productId.toString()]);
        const inventory =
          productQuantities.get(variantKey) || productQuantities.get(legacyKey);
        return { ...item.toObject(), inventoryMode: inventory.inventoryMode };
      });

      // Create order within the transaction
      const [createdOrder] = await Order.create(
        [
          {
            checkoutId: checkout._id,
            user: checkout.user,
            orderItems,
            shippingAddress: checkout.shippingAddress,
            paymentMethod: checkout.paymentMethod,
            totalPrice: checkout.totalPrice,
            isPaid: checkout.isPaid,
            paidAt: checkout.isPaid ? checkout.paidAt : null,
            isDelivered: false,
            paymentStatus: checkout.isPaid ? "paid" : "pending",
            paymentDetails: checkout.paymentDetails,
            stockDeducted: true,
            stockRestored: false,
          },
        ],
        { session },
      );

      // Mark checkout as finalized
      checkout.isFinalized = true;
      checkout.finalizedAt = Date.now();

      await checkout.save({ session });

      // Delete only the validated cart within the transaction
      const deletedCart = await Cart.findOneAndDelete(
        {
          _id: cart._id,
          user: checkout.user,
        },
        { session },
      );

      if (!deletedCart) {
        throw createCheckoutError(
          409,
          "CART_CHANGED",
          "Your cart has changed. Please review your cart and try again.",
        );
      }

      finalOrder = createdOrder;
    });

    // Respond only after successful transaction commit
    return res.status(alreadyFinalized ? 200 : 201).json(finalOrder);
  } catch (error) {
    if (error.status && typeof error.code === "string") {
      return res.status(error.status).json({
        code: error.code,
        message: error.message,
      });
    }

    console.error("Checkout finalization error:", error);

    return res.status(500).json({
      message: "Unable to finalize your order. Please try again.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

module.exports = router;
