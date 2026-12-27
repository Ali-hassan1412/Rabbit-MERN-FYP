const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const { protect, admin } = require("../middleware/authMiddleware");

const router = express.Router();
const adminOperationLock = mongoose.connection.collection(
  "admin_operation_locks",
);

const createAdminError = (status, message, code) => {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  return error;
};

const runAdminTransaction = async (req, operation) => {
  // Initialize the shared lock safely before starting a transaction
  try {
    await adminOperationLock.updateOne(
      { _id: "user-management" },
      { $setOnInsert: { version: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  const session = await mongoose.startSession();

  try {
    return await session.withTransaction(async () => {
      // Serialize administrator management operations
      await adminOperationLock.updateOne(
        { _id: "user-management" },
        { $inc: { version: 1 } },
        { session },
      );

      // Recheck administrator permissions inside the transaction
      const currentAdmin = await User.findById(req.user._id)
        .select("role")
        .session(session);

      if (!currentAdmin || currentAdmin.role !== "admin") {
        throw createAdminError(
          403,
          "Administrator access is required.",
          "ADMIN_ACCESS_REQUIRED",
        );
      }

      return await operation(session);
    });
  } finally {
    await session.endSession();
  }
};

const ensureOwnerProtected = (user) => {
  if (user.isOwner === true) {
    throw createAdminError(
      403,
      "The store owner cannot be deleted or demoted.",
      "OWNER_PROTECTED",
    );
  }
};

const ensureAdminRemains = async (user, session) => {
  if (user.role !== "admin") return;

  const adminCount = await User.countDocuments({
    role: "admin",
  }).session(session);

  if (adminCount <= 1) {
    throw createAdminError(
      403,
      "The last administrator cannot be deleted or demoted.",
      "LAST_ADMIN_PROTECTED",
    );
  }
};
router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({
      message: "Invalid user ID.",
    });
  }

  next();
});

// @route GET /api/admin/users
// @desc Get all users (Admin only)
// @access Private/admin
router.get("/", protect, admin, async (req, res) => {
  try {
    const users = await User.find({}).select("-password");
    res.json(users);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route POST /api/admin/users
// @desc Add a new user (admin only)
// @access Private/Admin
router.post("/", protect, admin, async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (req.body?.isOwner !== undefined) {
    return res.status(403).json({
      message: "Ownership cannot be assigned through the API.",
      code: "OWNER_ASSIGNMENT_FORBIDDEN",
    });
  }
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({
      message: "Name is required.",
      code: "INVALID_NAME",
    });
  }

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  ) {
    return res.status(400).json({
      message: "Please enter a valid email address.",
      code: "INVALID_EMAIL",
    });
  }

  if (typeof password !== "string" || !password.trim() || password.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters.",
      code: "INVALID_PASSWORD",
    });
  }

  if (role !== undefined && !["customer", "admin"].includes(role)) {
    return res.status(400).json({
      message: "Invalid user role.",
      code: "INVALID_ROLE",
    });
  }

  try {
    const user = await runAdminTransaction(req, async (session) => {
      const existingUser = await User.findOne({
        email: email.trim(),
      }).session(session);

      if (existingUser) {
        throw createAdminError(
          409,
          "This email address is already registered.",
          "EMAIL_EXISTS",
        );
      }

      const newUser = new User({
        name,
        email,
        password,
        role: role || "customer",
        isOwner: false,
      });

      return await newUser.save({ session });
    });
    res.status(201).json({
      message: "User created successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isOwner: user.isOwner === true,
      },
    });
  } catch (error) {
    if ([403, 409].includes(error.status)) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email address is already registered.",
        code: "EMAIL_EXISTS",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: Object.values(error.errors)
          .map((item) => item.message)
          .join(", "),
      });
    }

    console.error(error.message);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route PUT /api/admin/users/:id
// @desc Update user info (admin only) - Name, email and role
// @access Private/Admin
router.put("/:id", protect, admin, async (req, res) => {
  try {
    const { name, email, role } = req.body || {};
    if (req.body?.isOwner !== undefined) {
      return res.status(403).json({
        message: "Ownership cannot be modified through the API.",
        code: "OWNER_MODIFICATION_FORBIDDEN",
      });
    }

    const updatedUser = await runAdminTransaction(req, async (session) => {
      const user = await User.findById(req.params.id).session(session);

      if (!user) {
        throw createAdminError(404, "User not found", "USER_NOT_FOUND");
      }

      if (
        user.isOwner === true &&
        req.user._id.toString() !== user._id.toString()
      ) {
        throw createAdminError(
          403,
          "Only the store owner can update their account information.",
          "OWNER_PROTECTED",
        );
      }
      if (role !== undefined) {
        if (!["customer", "admin"].includes(role)) {
          throw createAdminError(400, "Invalid user role.", "INVALID_ROLE");
        }

        if (user.role === "admin" && role === "customer") {
          ensureOwnerProtected(user);
          await ensureAdminRemains(user, session);
        }

        if (
          req.user._id.toString() === user._id.toString() &&
          role !== user.role
        ) {
          throw createAdminError(
            403,
            "You cannot change your own administrator role.",
            "SELF_ROLE_CHANGE_FORBIDDEN",
          );
        }
      }

      if (name !== undefined) {
        if (typeof name !== "string" || !name.trim()) {
          throw createAdminError(400, "Name is required.", "INVALID_NAME");
        }

        user.name = name.trim();
      }

      if (email !== undefined) {
        if (
          typeof email !== "string" ||
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
          throw createAdminError(
            400,
            "Invalid email address.",
            "INVALID_EMAIL",
          );
        }

        user.email = email.trim();
      }

      if (role !== undefined) {
        user.role = role;
      }

      return await user.save({ session });
    });

    res.json({
      message: "User updated successfully",
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        isOwner: updatedUser.isOwner === true,
      },
    });
  } catch (error) {
    if ([400, 403, 404].includes(error.status)) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email address is already registered.",
        code: "EMAIL_EXISTS",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: Object.values(error.errors)
          .map((item) => item.message)
          .join(", "),
      });
    }

    console.error(error.message);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route DELETE /api/admin/users/:id
// @desc Delete a user
// @access Private/Admin
router.delete("/:id", protect, admin, async (req, res) => {
  try {
    await runAdminTransaction(req, async (session) => {
      const user = await User.findById(req.params.id).session(session);

      if (!user) {
        throw createAdminError(404, "User not found", "USER_NOT_FOUND");
      }

      ensureOwnerProtected(user);
      await ensureAdminRemains(user, session);

      if (req.user._id.toString() === user._id.toString()) {
        throw createAdminError(
          403,
          "You cannot delete your own administrator account.",
          "SELF_DELETE_FORBIDDEN",
        );
      }

      await user.deleteOne({ session });
    });

    res.json({
      message: "User deleted successfully",
    });
  } catch (error) {
    if ([403, 404].includes(error.status)) {
      return res.status(error.status).json({
        message: error.message,
        code: error.code,
      });
    }

    console.error(error.message);
    res.status(500).json({ message: "Server Error" });
  }
});
module.exports = router;
