const mongoose = require("mongoose");

const deliverySettingsSchema = new mongoose.Schema(
  {
    restaurantAddress: { type: String, required: true, trim: true },
    latitude: { type: Number, required: true, min: -90, max: 90 },
    longitude: { type: Number, required: true, min: -180, max: 180 },
    baseFee: { type: Number, required: true, min: 0, default: 0 },
    feePerKm: { type: Number, required: true, min: 1 },
  },
  { timestamps: true },
);

module.exports =
  mongoose.models.DeliverySettings ||
  mongoose.model("DeliverySettings", deliverySettingsSchema);
