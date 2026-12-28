const express = require("express");
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const { getEffectivePrice } = require("../utils/productPricing");
const { isValidProductVariant } = require("../utils/productValidation");
const { protect, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

const calculateCartTotal = (products) => {
  return Number(
    products
      .reduce((total, item) => total + item.price * item.quantity, 0)
      .toFixed(2),
  );
};

// Validate guest ID format
const isValidGuestId = (guestId) => {
  return (
    typeof guestId === "string" &&
    /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      guestId,
    )
  );
};

// Validate cart quantity
const isValidQuantity = (quantity, allowZero = false) => {
  return Number.isSafeInteger(quantity) && quantity >= (allowZero ? 0 : 1);
};

// Legacy products share stock; variant products have separate stock pools.
const getStockKey = (product, size, color) =>
  JSON.stringify(
    product.inventoryMode === "variant"
      ? [String(product._id), size, color]
      : [String(product._id)],
  );

const getAvailableStock = (product, size, color) => {
  const stock =
    product.inventoryMode === "variant"
      ? (product.variants?.find((v) => v.size === size && v.color === color)
          ?.stock ?? 0)
      : product.countInStock;
  if (!isValidQuantity(stock, true)) throw new Error("Invalid product stock.");
  return stock;
};

const getProductCartQuantity = (cart, product, size, color) => {
  const key = getStockKey(product, size, color);
  return (cart?.products || []).reduce((total, item) => {
    if (
      String(item.productId) === String(product._id) &&
      getStockKey(product, item.size, item.color) === key
    ) {
      return total + item.quantity;
    }
    return total;
  }, 0);
};

// Helper function to get a cart by user ID or guest ID
const getCart = async (userId, guestId) => {
  if (userId) {
    return await Cart.findOne({ user: userId });
  } else if (isValidGuestId(guestId)) {
    return await Cart.findOne({
      guestId,
      user: null,
    });
  }
  return null;
};

// Reconcile cart items with current product availability
const reconcileCart = async (cart, session) => {
  const adjustments = [];
  const validProducts = [];
  const allocatedStock = new Map();
  let originalPriceChanged = false;

  for (const item of cart.products) {
    const product = await Product.findById(item.productId).session(session);

    const requestedQuantity = item.quantity;
    let acceptedQuantity = 0;
    let reason = "";

    if (!product) {
      reason = "Product no longer exists.";
    } else if (!product.isPublished) {
      reason = "Product is no longer available.";
    } else if (!isValidProductVariant(product, item.size, item.color)) {
      reason = "Selected size or color is no longer available.";
    } else if (!isValidQuantity(requestedQuantity)) {
      throw new Error("Invalid cart quantity.");
    } else {
      const productId = getStockKey(product, item.size, item.color);

      const alreadyAllocated = allocatedStock.get(productId) || 0;

      const availableQuantity = Math.max(
        0,
        getAvailableStock(product, item.size, item.color) - alreadyAllocated,
      );

      acceptedQuantity = Math.min(requestedQuantity, availableQuantity);

      if (acceptedQuantity < requestedQuantity) {
        reason =
          acceptedQuantity === 0
            ? "No remaining stock is available."
            : "Available stock has been reduced.";
      }

      allocatedStock.set(productId, alreadyAllocated + acceptedQuantity);
    }

    if (acceptedQuantity !== requestedQuantity) {
      adjustments.push({
        productId: item.productId,
        name: product?.name || item.name,
        size: item.size,
        color: item.color,
        requestedQuantity,
        acceptedQuantity,
        reason,
      });
    }

    if (acceptedQuantity > 0) {
      const effectivePrice = getEffectivePrice(product);

      if (item.price !== effectivePrice) {
        adjustments.push({
          type: "PRICE_CHANGED",
          productId: item.productId,
          name: product.name,
          size: item.size,
          color: item.color,
          requestedQuantity,
          acceptedQuantity,
          previousPrice: item.price,
          newPrice: effectivePrice,
          reason: `Price changed from Rs. ${item.price.toFixed(2)} to Rs. ${effectivePrice.toFixed(2)}.`,
        });
      }

      if (item.originalPrice !== product.price) {
        originalPriceChanged = true;
      }

      validProducts.push({
        ...item.toObject(),
        quantity: acceptedQuantity,
        price: effectivePrice,
        originalPrice: product.price,
      });
    }
  }

  if (adjustments.length > 0 || originalPriceChanged) {
    cart.products = validProducts;

    cart.totalPrice = calculateCartTotal(cart.products);

    await cart.save({ session });
  }

  return { cart, adjustments };
};

// Create the cart - @route POST /api/cart
// @desc Add a product to the cart for a guest or logged in user
// @access Public
router.post("/", optionalAuth, async (req, res) => {
  const { productId, quantity, size, color, guestId } = req.body;
  const userId = req.user?._id;

  if (!isValidQuantity(quantity)) {
    return res.status(400).json({
      message: "Quantity must be a positive whole number.",
    });
  }

  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }
  try {
    const product = await Product.findOne({
      _id: productId,
      isPublished: true,
    });

    if (!product) {
      return res.status(404).json({
        code: "PRODUCT_UNAVAILABLE",
        message: "This product is currently unavailable.",
      });
    }

    // Validate selected size and color
    if (!isValidProductVariant(product, size, color)) {
      return res.status(400).json({
        code: "INVALID_VARIANT",
        message: "Please select a valid size and color for this product.",
      });
    }

    // Determine if the user is logged in or guest
    let cart = await getCart(userId, guestId);

    // Calculate existing quantity within the relevant stock pool
    const existingQuantity = getProductCartQuantity(cart, product, size, color);
    const requestedQuantity = existingQuantity + quantity;

    // Prevent combined quantity overflow
    if (!isValidQuantity(requestedQuantity)) {
      return res.status(400).json({
        message: "The combined quantity exceeds the allowed range.",
      });
    }

    // Validate available product stock
    if (requestedQuantity > getAvailableStock(product, size, color)) {
      const availableQuantity = Math.max(
        0,
        getAvailableStock(product, size, color) - existingQuantity,
      );

      return res.status(400).json({
        code: "INSUFFICIENT_STOCK",
        message:
          availableQuantity === 0
            ? "No additional stock is available for this selection."
            : `You can only add ${availableQuantity} more unit(s) of this selection.`,
        availableQuantity,
      });
    }

    // if the cart exists, update it
    if (cart) {
      const productIndex = cart.products.findIndex(
        (p) =>
          p.productId.toString() === String(productId) &&
          p.size === size &&
          p.color === color,
      );

      if (productIndex > -1) {
        // Increase the existing variant quantity
        cart.products[productIndex].quantity += quantity;
      } else {
        // add new product
        cart.products.push({
          productId,
          name: product.name,
          image: product.images[0].url,
          price: getEffectivePrice(product),
          originalPrice: product.price,
          size,
          color,
          quantity,
        });
      }

      //   Recalculate the total price
      cart.totalPrice = calculateCartTotal(cart.products);
      await cart.save();
      return res.status(200).json(cart);
    } else {
      // Create a new cart for the guest or user
      const newCart = await Cart.create({
        user: userId || undefined,
        guestId: userId ? undefined : guestId,
        products: [
          {
            productId,
            name: product.name,
            image: product.images[0].url,
            price: getEffectivePrice(product),
            originalPrice: product.price,
            size,
            color,
            quantity,
          },
        ],
        totalPrice: Number((getEffectivePrice(product) * quantity).toFixed(2)),
      });
      return res.status(201).json(newCart);
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

// Update the quantity - @route PUT /api/cart
// @desc Update product quantity in the cart for a guest or logged-in user
// @access Public
router.put("/", optionalAuth, async (req, res) => {
  const { productId, quantity, size, color, guestId } = req.body;
  const userId = req.user?._id;

  if (!isValidQuantity(quantity, true)) {
    return res.status(400).json({
      message: "Quantity must be a non-negative whole number.",
    });
  }
  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }

  try {
    let cart = await getCart(userId, guestId);
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const productIndex = cart.products.findIndex(
      (p) =>
        p.productId.toString() === String(productId) &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      // Update quantity
      if (quantity > 0) {
        const currentQuantity = cart.products[productIndex].quantity;

        // Validate stock when increasing quantity
        if (quantity > currentQuantity) {
          const product = await Product.findOne({
            _id: productId,
            isPublished: true,
          });

          if (!product) {
            return res.status(404).json({
              code: "PRODUCT_UNAVAILABLE",
              message: "This product is currently unavailable.",
            });
          }

          // Validate selected size and color
          if (!isValidProductVariant(product, size, color)) {
            return res.status(400).json({
              code: "INVALID_VARIANT",
              message: "The selected size or color is no longer available.",
            });
          }

          // Calculate quantity within the relevant stock pool
          const existingQuantity = getProductCartQuantity(
            cart,
            product,
            size,
            color,
          );

          const otherAllocatedQuantity = existingQuantity - currentQuantity;

          const requestedQuantity = otherAllocatedQuantity + quantity;

          // Prevent combined quantity overflow
          if (!isValidQuantity(requestedQuantity)) {
            return res.status(400).json({
              message: "The combined quantity exceeds the allowed range.",
            });
          }

          // Validate available stock
          if (requestedQuantity > getAvailableStock(product, size, color)) {
            const availableQuantity = Math.max(
              0,
              getAvailableStock(product, size, color) - otherAllocatedQuantity,
            );

            return res.status(400).json({
              code: "INSUFFICIENT_STOCK",
              message:
                availableQuantity === 0
                  ? "No stock is available for this variant."
                  : `You can only have ${availableQuantity} unit(s) of this variant in your cart.`,
              availableQuantity,
            });
          }
        }

        cart.products[productIndex].quantity = quantity;
      } else {
        // Allow removal even if the product is out of stock
        cart.products.splice(productIndex, 1);
      }

      cart.totalPrice = calculateCartTotal(cart.products);
      await cart.save();
      return res.status(200).json(cart);
    } else {
      return res.status(404).json({ message: "Product not found in cart" });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Delete product from Cart - @route DELETE /api/cart
// @desc Remove a product from the cart
// @access Public
router.delete("/", optionalAuth, async (req, res) => {
  const { productId, size, color, guestId } = req.body;
  const userId = req.user?._id;
  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }
  try {
    let cart = await getCart(userId, guestId);

    if (!cart) return res.status(404).json({ message: "Cart not found" });

    const productIndex = cart.products.findIndex(
      (p) =>
        p.productId.toString() === String(productId) &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      cart.products.splice(productIndex, 1);

      cart.totalPrice = calculateCartTotal(cart.products);
      await cart.save();
      return res.status(200).json(cart);
    } else {
      return res.status(404).json({ message: "Product not found in cart" });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server Error" });
  }
});

// Display Cart - @route GET /api/cart
//  @desc Get logged-in user's or guest user's cart
// @access Public
router.get("/", optionalAuth, async (req, res) => {
  const { guestId } = req.query;
  const userId = req.user?._id;
  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }

  try {
    const cart = await getCart(userId, guestId);
    if (cart) {
      res.json(cart);
    } else {
      res.status(200).json({
        products: [],
        totalPrice: 0,
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

// Reconcile Cart - @route POST /api/cart/reconcile
// @desc Automatically correct unavailable cart items
// @access Public
router.post("/reconcile", optionalAuth, async (req, res) => {
  const { guestId } = req.body;
  const userId = req.user?._id;

  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }

  let session;

  try {
    session = await mongoose.startSession();

    let result;

    await session.withTransaction(async () => {
      const cart = await Cart.findOne(
        userId ? { user: userId } : { guestId, user: null },
      ).session(session);

      if (!cart) {
        result = {
          cart: {
            products: [],
            totalPrice: 0,
          },
          adjustments: [],
        };

        return;
      }

      result = await reconcileCart(cart, session);
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Cart reconciliation error:", error);

    return res.status(500).json({
      message: "Unable to validate your cart. Please try again.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

// Merge Cart - @route POST /api/cart/merge
// @desc Merge guest cart into user cart on login
// @access Private
router.post("/merge", protect, async (req, res) => {
  const { guestId } = req.body;

  if (!isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }

  const session = await mongoose.startSession();

  try {
    let mergedCart;
    let adjustments = [];

    await session.withTransaction(async () => {
      // Reset results in case the transaction is retried
      mergedCart = null;
      adjustments = [];

      // Find guest cart and user cart
      const guestCart = await Cart.findOne({
        guestId,
        user: null,
      }).session(session);

      const userCart = await Cart.findOne({
        user: req.user._id,
      }).session(session);

      if (!guestCart || guestCart.products.length === 0) {
        if (userCart) {
          const reconciled = await reconcileCart(userCart, session);

          mergedCart = reconciled.cart;
          adjustments = reconciled.adjustments;
        } else {
          mergedCart = {
            products: [],
            totalPrice: 0,
          };
        }

        return;
      }

      // Use the existing user cart or initialize a new cart
      const targetCart =
        userCart ||
        new Cart({
          user: req.user._id,
          products: [],
          totalPrice: 0,
        });

      // Merge guest products within available stock
      for (const guestItem of guestCart.products) {
        const product = await Product.findOne({
          _id: guestItem.productId,
          isPublished: true,
        }).session(session);

        const requestedQuantity = guestItem.quantity;

        // Validate guest quantity
        if (!isValidQuantity(requestedQuantity)) {
          throw new Error("Invalid guest cart quantity.");
        }

        // Calculate existing quantity within the relevant stock pool
        const existingQuantity = product
          ? getProductCartQuantity(
              targetCart,
              product,
              guestItem.size,
              guestItem.color,
            )
          : 0;

        // Calculate remaining available stock for a valid variant
        const availableQuantity =
          product &&
          isValidProductVariant(product, guestItem.size, guestItem.color) &&
          isValidQuantity(existingQuantity, true)
            ? Math.max(
                0,
                getAvailableStock(product, guestItem.size, guestItem.color) -
                  existingQuantity,
              )
            : 0;

        const acceptedQuantity = Math.min(requestedQuantity, availableQuantity);

        // Record stock adjustments for frontend notifications
        if (acceptedQuantity < requestedQuantity) {
          adjustments.push({
            productId: guestItem.productId,
            name: product?.name || guestItem.name,
            size: guestItem.size,
            color: guestItem.color,
            requestedQuantity,
            acceptedQuantity,
          });
        }

        // Skip unavailable products
        if (acceptedQuantity === 0) continue;

        const productIndex = targetCart.products.findIndex(
          (item) =>
            item.productId.toString() === guestItem.productId.toString() &&
            item.size === guestItem.size &&
            item.color === guestItem.color,
        );

        if (productIndex > -1) {
          targetCart.products[productIndex].quantity += acceptedQuantity;
        } else {
          targetCart.products.push({
            productId: guestItem.productId,
            name: guestItem.name,
            image: guestItem.image,
            price: guestItem.price,
            originalPrice: guestItem.originalPrice,
            size: guestItem.size,
            color: guestItem.color,
            quantity: acceptedQuantity,
          });
        }
      }

      // Reconcile merged cart with current stock and prices
      const reconciled = await reconcileCart(targetCart, session);

      adjustments.push(...reconciled.adjustments);

      // Recalculate total price
      targetCart.totalPrice = calculateCartTotal(targetCart.products);

      await targetCart.save({ session });

      // Delete guest cart within the same transaction
      const deletedCart = await Cart.findOneAndDelete(
        {
          _id: guestCart._id,
          guestId,
          user: null,
        },
        { session },
      );

      if (!deletedCart) {
        throw new Error("Guest cart could not be deleted");
      }

      mergedCart = targetCart;
    });

    return res.status(200).json({
      cart: mergedCart,
      adjustments,
    });
  } catch (error) {
    console.error("Cart merge error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Cart conflict. Please try again.",
      });
    }

    return res.status(500).json({
      message: "Failed to merge cart",
    });
  } finally {
    await session.endSession();
  }
});

module.exports = router;
