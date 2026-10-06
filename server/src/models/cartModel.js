const mongoose = require("mongoose");

const cartItemSchema =
  new mongoose.Schema(
    {

      product: {
        type:
          mongoose.Schema.Types.ObjectId,
        ref: "Product",
        required: true,
      },

      quantity: {
        type: Number,
        default: 1,
        min: 1,
      },

      // =========================
      // SIZE (pizza)
      // =========================

      size: {
        type: String,
        default: null,
      },

      // =========================
      // PRICE
      // giá tại thời điểm add cart
      // =========================

      price: {
        type: Number,
        required: true,
        default: 0,
        min: 0,
      },

    },
    {
      _id: true,
    }
  );

const cartSchema =
  new mongoose.Schema(

    {

      user: {
        type:
          mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true,
      },

      items: {
        type: [cartItemSchema],
        default: [],
      },

    },

    {
      timestamps: true,
    }

  );

module.exports =
  mongoose.model(
    "Cart",
    cartSchema
  );