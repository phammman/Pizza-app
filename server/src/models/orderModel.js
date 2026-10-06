const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    size: {
      type: String,
      default: null,
    },
    price: {
      type: Number,
      required: true,
      default: 0,
    },
    name: {
      type: String,
      default: "",
    },
    image: {
      type: String,
      default: "",
    },
  },
  {
    _id: true,
  },
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    items: {
      type: [orderItemSchema],
      default: [],
    },

    totalPrice: {
      type: Number,
      required: true,
      default: 0,
    },

    itemSubtotal: {
      type: Number,
      default: 0,
    },

    deliveryFee: {
      type: Number,
      default: 0,
    },

    deliveryDistanceKm: {
      type: Number,
      default: null,
    },

    deliveryAddressId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },

    deliveryAddressSnapshot: {
      label: { type: String, default: "" },
      recipientName: { type: String, default: "" },
      phone: { type: String, default: "" },
      address: { type: String, default: "" },
      details: { type: String, default: "" },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
    },

    customerName: {
      type: String,
      required: true,
      trim: true,
    },

    phone: {
      type: String,
      default: "",
      trim: true,
    },

    address: {
      type: String,
      required: true,
      trim: true,
    },

    note: {
      type: String,
      default: "",
      trim: true,
    },

    // =============================
    // PAYMENT
    // =============================

    paymentMethod: {
      type: String,
      enum: ["cod", "momo"],
      default: "cod",
    },

    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed", "refunded"],
      default: "pending",
    },

    paymentInfo: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    // =============================
    // MOMO PAYMENT
    // =============================

    momoOrderId: {
      type: String,
      default: null,
      index: true,
    },

    momoRequestId: {
      type: String,
      default: null,
    },

    momoTransId: {
      type: String,
      default: null,
    },

    momoResultCode: {
      type: Number,
      default: null,
    },

    momoMessage: {
      type: String,
      default: "",
    },

    momoPaidAt: {
      type: Date,
      default: null,
    },

    // =============================
    // ORDER STATUS
    // =============================

    status: {
      type: String,
      enum: ["pending", "confirmed", "shipping", "done", "cancelled"],
      default: "pending",
    },

    stockDeducted: {
      type: Boolean,
      default: false,
    },

    // =============================
    // CANCEL INFO
    // =============================

    cancelReason: {
      type: String,
      default: "",
    },

    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Order", orderSchema);
