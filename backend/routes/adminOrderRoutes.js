const express = require("express");
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { protect, admin } = require("../middleware/authMiddleware");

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

// @route GET. /api/admin/orders
// @desc Get all the orders (admin only)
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

      // Repeated requests must not restore stock twice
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
        // Shipped products require a separate return process
        if (order.status === "Shipped") {
          throw createOrderError(
            409,
            "RETURN_REQUIRED",
            "Shipped orders require a product return before cancellation.",
          );
        }

        // Restore only confirmed deducted inventory
        if (order.stockDeducted && !order.stockRestored) {
          const productQuantities = new Map();

          if (!order.orderItems.length) {
            throw createOrderError(
              409,
              "EMPTY_ORDER",
              "Cannot restore inventory for an empty order.",
            );
          }

          // Combine quantities across all variants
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

            const quantity =
              (productQuantities.get(productId) || 0) + item.quantity;

            if (!Number.isSafeInteger(quantity)) {
              throw createOrderError(
                409,
                "INVALID_QUANTITY",
                "Combined quantity exceeds the allowed range.",
              );
            }

            productQuantities.set(productId, quantity);
          }

          // Restore inventory once per product
          for (const [productId, quantity] of productQuantities) {
            const product = await Product.findById(productId).session(session);

            if (!product) {
              throw createOrderError(
                409,
                "PRODUCT_NOT_FOUND",
                "A product no longer exists. Inventory requires manual review.",
              );
            }

            const restoredStock = product.countInStock + quantity;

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

            await Product.updateOne(
              { _id: productId },
              {
                $inc: {
                  countInStock: quantity,
                },
              },
              { session },
            );
          }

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
