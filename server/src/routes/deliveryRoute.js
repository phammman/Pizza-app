const express = require("express");
const DeliverySettings = require("../models/deliverySettingsModel");
const User = require("../models/userModel");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware");
const {
  calculateDeliveryQuote,
  assertCoordinates,
} = require("../services/deliveryService");
const {
  isVietnamCoordinate,
  reverseVietnameseAddress,
  searchVietnameseAddresses,
} = require("../services/geocodingService");

const router = express.Router();

router.get("/geocode", async (req, res) => {
  const query = String(req.query.q || "").trim();
  if (query.length < 3) {
    return res.status(400).json({
      success: false,
      message: "Nhập ít nhất 3 ký tự để tìm địa chỉ",
    });
  }

  try {
    const requestedLatitude = Number(req.query.lat);
    const requestedLongitude = Number(req.query.lon);
    const bias = isVietnamCoordinate(requestedLatitude, requestedLongitude)
      ? { latitude: requestedLatitude, longitude: requestedLongitude }
      : { latitude: 10.7769, longitude: 106.7009 };
    const features = await searchVietnameseAddresses({
      query: query.slice(0, 160),
      latitude: bias.latitude,
      longitude: bias.longitude,
    });

    res.set("Cache-Control", "public, max-age=60");
    res.json({ type: "FeatureCollection", features });
  } catch (error) {
    res.status(502).json({
      success: false,
      message: "Dịch vụ gợi ý địa chỉ hiện không khả dụng",
    });
  }
});

router.get("/reverse", async (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lon);
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return res
      .status(400)
      .json({ success: false, message: "Tọa độ không hợp lệ" });
  }

  try {
    const feature = await reverseVietnameseAddress(latitude, longitude);
    res.set("Cache-Control", "public, max-age=300");
    res.json({ type: "FeatureCollection", features: [feature] });
  } catch (error) {
    res.status(error.statusCode || 502).json({
      success: false,
      message: error.message || "Không thể tra địa chỉ từ vị trí này",
    });
  }
});

router.get("/settings", async (req, res) => {
  try {
    const settings = await DeliverySettings.findOne().lean();
    if (!settings) {
      return res.json({ success: true, configured: false, data: null });
    }

    let restaurantAddress = "";
    let locationVerified = false;
    try {
      const reverseResult = await reverseVietnameseAddress(settings.latitude, settings.longitude);
      restaurantAddress = reverseResult.properties.formattedAddress;
      locationVerified = true;
      if (settings.restaurantAddress !== restaurantAddress) {
        await DeliverySettings.updateOne({ _id: settings._id }, { restaurantAddress });
      }
    } catch {
      locationVerified = false;
    }

    res.json({
      success: true,
      configured: locationVerified,
      data: {
        restaurantAddress,
        latitude: locationVerified ? settings.latitude : "",
        longitude: locationVerified ? settings.longitude : "",
        baseFee: settings.baseFee,
        feePerKm: settings.feePerKm,
        locationVerified,
      },
    });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Không tải được cấu hình giao hàng" });
  }
});

router.put("/settings", verifyToken, requireAdmin, async (req, res) => {
  try {
    const requestedRestaurantAddress = String(req.body.restaurantAddress || "").trim();
    const { latitude, longitude } = assertCoordinates(req.body, "Nhà hàng");
    const baseFee = Number(req.body.baseFee);
    const feePerKm = Number(req.body.feePerKm);

    if (!requestedRestaurantAddress) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn vị trí nhà hàng trên bản đồ",
      });
    }
    if (
      !Number.isInteger(baseFee) ||
      baseFee < 0 ||
      !Number.isInteger(feePerKm) ||
      feePerKm <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Phí cơ bản phải từ 0đ và phí mỗi km phải lớn hơn 0đ",
      });
    }

    const reverseResult = await reverseVietnameseAddress(latitude, longitude);
    const restaurantAddress = reverseResult.properties.formattedAddress;
    const settings = await DeliverySettings.findOneAndUpdate(
      {},
      { restaurantAddress, latitude, longitude, baseFee, feePerKm },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    res.json({ success: true, data: settings });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Không thể lưu cấu hình giao hàng",
    });
  }
});

router.post("/quote", verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("addresses");
    const address = user?.addresses.id(req.body.addressId);
    if (!address) {
      return res
        .status(404)
        .json({ success: false, message: "Vui lòng chọn địa chỉ đã lưu" });
    }

    const settings = await DeliverySettings.findOne().lean();
    if (!settings) {
      return res.status(503).json({
        success: false,
        message: "Nhà hàng chưa cấu hình vị trí và phí giao hàng",
      });
    }

    await reverseVietnameseAddress(address.latitude, address.longitude);
    await reverseVietnameseAddress(settings.latitude, settings.longitude);
    const quote = await calculateDeliveryQuote(settings, address, settings);
    res.json({ success: true, data: quote });
  } catch (error) {
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Không thể tính phí giao hàng",
    });
  }
});

module.exports = router;
