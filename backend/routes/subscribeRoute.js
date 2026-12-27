const express = require("express");
const Subscriber = require("../models/Subscriber");

const router = express.Router();

// @route POST /api/subscribe
// @desc Handle newsletter subscription
// @access Public
router.post("/subscribe", async (req, res) => {
  const { email } = req.body || {};

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
      code: "INVALID_EMAIL",
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  try {
    const existingSubscriber = await Subscriber.findOne({
      email: normalizedEmail,
    });

    if (existingSubscriber) {
      return res.status(409).json({
        message: "You are already subscribed to our newsletter.",
        code: "ALREADY_SUBSCRIBED",
      });
    }

    await Subscriber.create({
      email: normalizedEmail,
    });

    res.status(201).json({
      message: "Successfully subscribed to our newsletter.",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "You are already subscribed to our newsletter.",
        code: "ALREADY_SUBSCRIBED",
      });
    }

    console.error("Newsletter subscription error:", error.message);

    res.status(500).json({
      message: "Unable to subscribe. Please try again later.",
    });
  }
});

module.exports = router;
