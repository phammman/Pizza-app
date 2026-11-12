const mongoose = require("mongoose");

const savedAddressSchema = new mongoose.Schema(
  {
    label: { type: String, default: "Nhà riêng", trim: true },
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    details: { type: String, default: "", trim: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const userSchema = new mongoose.Schema(
  {
    name: String,

    email: {
      type: String,
      unique: true,
      required: true,
      trim: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: true,
    },

    role: {
      type: String,
      enum: ["user", "staff", "manager", "admin"],
      default: "user",
    },

    phone: {
      type: String,
      default: "",
    },

    addresses: {
      type: [savedAddressSchema],
      default: [],
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    // =========================
    // EMAIL VERIFY
    // =========================
    isVerified: {
      type: Boolean,
      default: false,
    },

    otpCode: {
      type: String,
      default: null,
    },

    otpExpire: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("User", userSchema);
