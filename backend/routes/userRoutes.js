const express = require("express");
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Route for user registration - @route POST /api/users/register
// @desc Register a new user
// @access Public
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (
    typeof name !== "string" ||
    typeof email !== "string" ||
    typeof password !== "string" ||
    !name.trim() ||
    !email.trim() ||
    !password.trim()
  ) {
    return res.status(400).json({
      message: "Please fill in all required fields.",
      code: "REQUIRED_FIELDS",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
      code: "INVALID_EMAIL",
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters.",
      code: "INVALID_PASSWORD",
    });
  }

  try {
    // Registration logic
    let user = await User.findOne({ email });

    if (user)
      return res.status(409).json({
        message: "Email is already registered.",
        code: "EMAIL_EXISTS",
      });

    user = new User({
      name: name.trim(),
      email: email.trim(),
      password,
      role: "customer",
      isOwner: false,
    });
    await user.save();

    // Create JWT Payload
    const payload = { user: { id: user._id, role: user.role } };

    // Sign and return the token along with user data
    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: "720h" },
      (err, token) => {
        if (err) throw err;

        //Send the user and token in response
        res.status(201).json({
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isOwner: user.isOwner === true,
          },
          token,
        });
      },
    );
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email is already registered.",
        code: "EMAIL_EXISTS",
      });
    }
    console.error("User route error:", error.message);
    res.status(500).json({
      message: "Server error. Please try again later.",
    });
  }
});

// Route for user login - @route POST /api/users/login
// @desc Authenticate user
// @access Public
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password.trim()
  ) {
    return res.status(400).json({
      message: "Email and password are required.",
      code: "REQUIRED_FIELDS",
    });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
      code: "INVALID_EMAIL",
    });
  }

  try {
    // Find the user by email
    let user = await User.findOne({ email });

    if (!user)
      return res.status(401).json({
        message: "Invalid email or password.",
        code: "INVALID_CREDENTIALS",
      });

    const isMatch = await user.matchPassword(password);

    if (!isMatch)
      return res.status(401).json({
        message: "Invalid email or password.",
        code: "INVALID_CREDENTIALS",
      });

    // Create JWT Payload
    const payload = { user: { id: user._id, role: user.role } };

    // Sign and return the token along with user data
    jwt.sign(
      payload,
      process.env.JWT_SECRET,
      { expiresIn: "720h" },
      (err, token) => {
        if (err) throw err;

        //Send the user and token in response
        res.json({
          user: {
            _id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            isOwner: user.isOwner === true,
          },
          token,
        });
      },
    );
  } catch (error) {
    console.error(error);
    res.status(500).json({
      message: "Server error. Please try again later.",
    });
  }
});

// User profile route - @route GET /api/users/profile
// @desc Get logged-in user's profile (Protected Route)
// @access Private
router.get("/profile", protect, async (req, res) => {
  res.json(req.user);
});

module.exports = router;
