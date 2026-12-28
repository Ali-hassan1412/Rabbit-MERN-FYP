const express = require("express");
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { protect, admin } = require("../middleware/authMiddleware");
const {
  isVariantInventory,
  getProductVariant,
} = require("../utils/productValidation");

const router = express.Router();

const createOrderError = (status, code, message) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({
      message: "Invalid order ID.",
    });
  }

  next();
});

// Restore inventory within the order cancellation transaction
const restoreOrderInventory = async (order, session) => {
  if (!order.orderItems.length) {
    throw createOrderError(
      409,
      "EMPTY_ORDER",
      "Cannot restore inventory for an empty order.",
    );
  }

  const productQuantities = new Map();

  // Group order items by product and inventory combination
  for (const item of order.orderItems) {
    if (
      !mongoose.isObjectIdOrHexString(item.productId) ||
      !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1
    ) {
      throw createOrderError(
        409,
        "INVALID_ORDER_ITEM",
        "Order contains invalid inventory information.",
      );
    }

    const productId = item.productId.toString();
    const inventoryMode = item.inventoryMode || "legacy";

    if (!["legacy", "variant"].includes(inventoryMode)) {
      throw createOrderError(
        409,
        "INVALID_INVENTORY_MODE",
        "Order contains an invalid inventory mode.",
      );
    }

    const key =
      inventoryMode === "variant"
        ? JSON.stringify([productId, inventoryMode, item.size, item.color])
        : JSON.stringify([productId, inventoryMode]);

    const quantity =
      (productQuantities.get(key)?.quantity || 0) + item.quantity;

    if (!Number.isSafeInteger(quantity)) {
      throw createOrderError(
        409,
        "INVALID_QUANTITY",
        "Combined quantity exceeds the allowed range.",
      );
    }

    productQuantities.set(key, {
      productId,
      inventoryMode,
      size: item.size,
      color: item.color,
      quantity,
    });
  }

  // Restore stock to the original inventory combination
  for (const item of productQuantities.values()) {
    const product = await Product.findById(item.productId).session(session);

    if (!product) {
      throw createOrderError(
        409,
        "PRODUCT_NOT_FOUND",
        "A product no longer exists. Inventory requires manual review.",
      );
    }

    const currentMode = isVariantInventory(product) ? "variant" : "legacy";

    // Prevent incorrect restoration after inventory migration
    if (currentMode !== item.inventoryMode) {
      throw createOrderError(
        409,
        "INVENTORY_MODE_CHANGED",
        `Inventory mode for ${product.name} has changed. Manual inventory review is required.`,
      );
    }

    const restoredStock = product.countInStock + item.quantity;

    if (
      !Number.isSafeInteger(product.countInStock) ||
      product.countInStock < 0 ||
      !Number.isSafeInteger(restoredStock)
    ) {
      throw createOrderError(
        409,
        "INVALID_STOCK",
        "Unable to safely restore product inventory.",
      );
    }

    if (currentMode === "variant") {
      const variant = getProductVariant(product, item.size, item.color);

      if (!variant) {
        throw createOrderError(
          409,
          "VARIANT_NOT_FOUND",
          `The ${item.size} / ${item.color} variant of ${product.name} no longer exists. Manual inventory review is required.`,
        );
      }

      const restoredVariantStock = variant.stock + item.quantity;

      if (
        !Number.isSafeInteger(variant.stock) ||
        variant.stock < 0 ||
        !Number.isSafeInteger(restoredVariantStock)
      ) {
        throw createOrderError(
          409,
          "INVALID_VARIANT_STOCK",
          "Unable to safely restore variant inventory.",
        );
      }

      variant.stock = restoredVariantStock;
      product.countInStock = restoredStock;
    } else {
      // Preserve legacy inventory compatibility
      product.countInStock = restoredStock;
    }

    await product.save({ session });
  }
};

// @route GET /api/admin/orders
// @desc Get all orders (Admin only)
// @access Private/Admin
router.get("/", protect, admin, async (req, res) => {
  try {
    const orders = await Order.find({})
      .sort({ createdAt: -1, _id: -1 })
      .populate("user", "name email");

    res.json(orders);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route PUT /api/admin/orders/:id
// @desc Update order status
// @access Private/Admin
router.put("/:id", protect, admin, async (req, res) => {
  let session;

  try {
    const { status } = req.body;

    const validStatuses = ["Processing", "Shipped", "Delivered", "Cancelled"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status.",
      });
    }

    session = await mongoose.startSession();

    let updatedOrder;

    await session.withTransaction(async () => {
      updatedOrder = null;

      const order = await Order.findById(req.params.id)
        .session(session)
        .populate("user", "name email");

      if (!order) {
        throw createOrderError(404, "ORDER_NOT_FOUND", "Order not found.");
      }

      // Prevent repeated stock restoration
      if (order.status === status) {
        updatedOrder = order;
        return;
      }

      // Delivered and cancelled orders are final
      if (
        order.isDelivered ||
        ["Delivered", "Cancelled"].includes(order.status)
      ) {
        throw createOrderError(
          409,
          "ORDER_STATUS_LOCKED",
          "Delivered or cancelled orders cannot be modified.",
        );
      }

      const allowedTransitions = {
        Processing: ["Shipped", "Delivered", "Cancelled"],
        Shipped: ["Delivered", "Cancelled"],
      };

      if (!allowedTransitions[order.status]?.includes(status)) {
        throw createOrderError(
          400,
          "INVALID_STATUS_TRANSITION",
          "Invalid order status transition.",
        );
      }

      // Paid orders require a separate refund process
      if (status === "Cancelled" && order.isPaid) {
        throw createOrderError(
          409,
          "REFUND_REQUIRED",
          "Paid orders require a refund before cancellation.",
        );
      }

      const now = new Date();

      // Handle delivered orders
      if (status === "Delivered") {
        order.isDelivered = true;
        order.deliveredAt = now;

        if (order.paymentMethod === "COD" && !order.isPaid) {
          order.isPaid = true;
          order.paidAt = now;
          order.paymentStatus = "paid";
        }
      }

      // Handle cancelled orders
      if (status === "Cancelled") {
        if (order.status === "Shipped") {
          throw createOrderError(
            409,
            "RETURN_REQUIRED",
            "Shipped orders require a product return before cancellation.",
          );
        }

        // Restore only confirmed deducted inventory
        if (order.stockDeducted && !order.stockRestored) {
          await restoreOrderInventory(order, session);

          order.stockRestored = true;
          order.stockRestoredAt = now;
        }

        order.isDelivered = false;
        order.paymentStatus = "cancelled";
      }

      order.status = status;

      updatedOrder = await order.save({ session });
    });

    // Respond only after successful transaction commit
    return res.json(updatedOrder);
  } catch (error) {
    if (error.status && typeof error.code === "string") {
      return res.status(error.status).json({
        code: error.code,
        message: error.message,
      });
    }

    console.error("Order status update error:", error);

    return res.status(500).json({
      message: "Unable to update order status. Please try again.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

// @route DELETE /api/admin/orders/:id
// @desc Delete an order
// @access Private/Admin
router.delete("/:id", protect, admin, (req, res) => {
  return res.status(405).json({
    code: "ORDER_DELETION_DISABLED",
    message:
      "Permanent order deletion is not allowed. Use order cancellation instead.",
  });
});

module.exports = router;
