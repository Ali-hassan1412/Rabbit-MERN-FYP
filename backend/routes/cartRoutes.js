const express = require("express");
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const { protect, optionalAuth } = require("../middleware/authMiddleware");

const router = express.Router();

// Validate guest ID format
const isValidGuestId = (guestId) => {
  return (
    typeof guestId === "string" &&
    /^guest_[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      guestId,
    )
  );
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

// Create the cart - @route POST /api/cart
// @desc Add a product to the cart for a guest or logged in user
// @access Public
router.post("/", optionalAuth, async (req, res) => {
  const { productId, quantity, size, color, guestId } = req.body;
  const userId = req.user?._id;
  if (!userId && !isValidGuestId(guestId)) {
    return res.status(400).json({
      message: "A valid guest ID is required.",
    });
  }
  try {
    const product = await Product.findById(productId);
    if (!product) return res.status(404).json({ message: "Product not found" });

    // Determine if the user is logged in or guest
    let cart = await getCart(userId, guestId);

    // if the cart exists, update it
    if (cart) {
      const productIndex = cart.products.findIndex(
        (p) =>
          p.productId.toString() === productId &&
          p.size === size &&
          p.color === color,
      );

      if (productIndex > -1) {
        // If the product already exists, update the quantity
        cart.products[productIndex].quantity += quantity;
      } else {
        // add new product
        cart.products.push({
          productId,
          name: product.name,
          image: product.images[0].url,
          price: product.price,
          size,
          color,
          quantity,
        });
      }

      //   Recalculate the total price
      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );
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
            price: product.price,
            size,
            color,
            quantity,
          },
        ],
        totalPrice: product.price * quantity,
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
        p.productId.toString() === productId &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      // update quantity
      if (quantity > 0) {
        cart.products[productIndex].quantity = quantity;
      } else {
        cart.products.splice(productIndex, 1); // Remove product if quantity is 0
      }

      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );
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
        p.productId.toString() === productId &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      cart.products.splice(productIndex, 1);

      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );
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

    await session.withTransaction(async () => {
      // Reset results in case the transaction is retried
      mergedCart = null;

      // Find guest cart and user cart
      const guestCart = await Cart.findOne({
        guestId,
        user: null,
      }).session(session);

      const userCart = await Cart.findOne({
        user: req.user._id,
      }).session(session);

      if (!guestCart || guestCart.products.length === 0) {
        mergedCart = userCart || {
          products: [],
          totalPrice: 0,
        };
        return;
      }

      if (userCart) {
        // Merge guest products into the existing user cart
        guestCart.products.forEach((guestItem) => {
          const productIndex = userCart.products.findIndex(
            (item) =>
              item.productId.toString() === guestItem.productId.toString() &&
              item.size === guestItem.size &&
              item.color === guestItem.color,
          );

          if (productIndex > -1) {
            userCart.products[productIndex].quantity += guestItem.quantity;
          } else {
            userCart.products.push(guestItem);
          }
        });

        // Recalculate total price
        userCart.totalPrice = userCart.products.reduce(
          (acc, item) => acc + item.price * item.quantity,
          0,
        );

        await userCart.save({ session });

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

        mergedCart = userCart;
      } else {
        // Assign guest cart to the authenticated user
        guestCart.user = req.user._id;
        guestCart.guestId = undefined;

        await guestCart.save({ session });

        mergedCart = guestCart;
      }
    });

    return res.status(200).json(mergedCart);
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
