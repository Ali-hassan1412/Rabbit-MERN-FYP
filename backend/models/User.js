const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },
    password: {
      type: String,
      required: true,
      minLength: 6,
    },
    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
    isOwner: {
      type: Boolean,
      default: false,
      immutable: true,
    },
  },
  { timestamps: true },
);

userSchema.pre("validate", function () {
  if (this.isOwner && this.role !== "admin") {
    this.invalidate("role", "The store owner must remain an administrator.");
  }
});

// Password Hash middleware before storing it on Database.
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Match User entered password to Hashed password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index(
  { isOwner: 1 },
  {
    unique: true,
    partialFilterExpression: { isOwner: true },
  },
);

module.exports = mongoose.model("User", userSchema);
