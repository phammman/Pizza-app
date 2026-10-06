const express = require("express");
const User = require("../models/userModel");
const { verifyToken } = require("../middlewares/authMiddleware");
const { reverseVietnameseAddress } = require("../services/geocodingService");

const router = express.Router();
router.use(verifyToken);

function normalizeAddress(input, existing = {}) {
  const rawLatitude = input.latitude ?? existing.latitude;
  const rawLongitude = input.longitude ?? existing.longitude;
  if (
    rawLatitude === null ||
    rawLatitude === undefined ||
    rawLatitude === "" ||
    rawLongitude === null ||
    rawLongitude === undefined ||
    rawLongitude === ""
  ) {
    throw Object.assign(new Error("Vui lòng chọn vị trí hợp lệ trên bản đồ"), {
      statusCode: 400,
    });
  }

  const latitude = Number(rawLatitude);
  const longitude = Number(rawLongitude);
  const address = String(input.address ?? existing.address ?? "").trim();

  if (!address)
    throw Object.assign(new Error("Vui lòng chọn địa chỉ trên bản đồ"), {
      statusCode: 400,
    });
  if (
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw Object.assign(new Error("Vui lòng chọn vị trí hợp lệ trên bản đồ"), {
      statusCode: 400,
    });
  }

  return {
    label:
      String(input.label ?? existing.label ?? "Nhà riêng").trim() ||
      "Nhà riêng",
    recipientName: String(
      input.recipientName ?? existing.recipientName ?? "",
    ).trim(),
    phone: String(input.phone ?? existing.phone ?? "").trim(),
    address,
    details: String(input.details ?? existing.details ?? "").trim(),
    latitude,
    longitude,
    isDefault:
      input.isDefault === undefined
        ? Boolean(existing.isDefault)
        : Boolean(input.isDefault),
  };
}

function setDefaultAddress(user, address) {
  for (const savedAddress of user.addresses) savedAddress.isDefault = false;
  address.isDefault = true;
}

router.get("/", async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("addresses");
    if (!user) return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản" });

    let changed = false;
    const addresses = await Promise.all(user.addresses.map(async (address) => {
      const snapshot = address.toObject();
      try {
        const reverseResult = await reverseVietnameseAddress(address.latitude, address.longitude);
        const formattedAddress = reverseResult.properties.formattedAddress;
        if (address.address !== formattedAddress) {
          address.address = formattedAddress;
          changed = true;
        }
        return { ...snapshot, address: formattedAddress, isVietnamVerified: true };
      } catch (error) {
        return {
          ...snapshot,
          address: "",
          latitude: null,
          longitude: null,
          isVietnamVerified: false,
          locationError: error.statusCode === 422
            ? "Địa chỉ này nằm ngoài Việt Nam hoặc không còn hợp lệ"
            : "Không thể xác minh địa chỉ lúc này",
        };
      }
    }));

    if (changed) await user.save();
    res.json({ success: true, data: addresses });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Không tải được sổ địa chỉ" });
  }
});

router.post("/", async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });

    const address = normalizeAddress(req.body);
    const reverseResult = await reverseVietnameseAddress(address.latitude, address.longitude);
    address.address = reverseResult.properties.formattedAddress;
    user.addresses ||= [];
    user.addresses.push(address);
    const savedAddress = user.addresses[user.addresses.length - 1];
    if (address.isDefault || user.addresses.length === 1)
      setDefaultAddress(user, savedAddress);

    await user.save();
    res.status(201).json({ success: true, data: savedAddress });
  } catch (error) {
    res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message: error.message || "Không thể lưu địa chỉ",
      });
  }
});

router.patch("/:addressId", async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const address = user?.addresses.id(req.params.addressId);
    if (!address)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy địa chỉ" });

    const updated = normalizeAddress(req.body, address);
    const reverseResult = await reverseVietnameseAddress(updated.latitude, updated.longitude);
    updated.address = reverseResult.properties.formattedAddress;
    Object.assign(address, updated);
    if (updated.isDefault) setDefaultAddress(user, address);

    await user.save();
    res.json({ success: true, data: address });
  } catch (error) {
    res
      .status(error.statusCode || 500)
      .json({
        success: false,
        message: error.message || "Không thể cập nhật địa chỉ",
      });
  }
});

router.patch("/:addressId/default", async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const address = user?.addresses.id(req.params.addressId);
    if (!address)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy địa chỉ" });

    setDefaultAddress(user, address);
    await user.save();
    res.json({ success: true, data: user.addresses });
  } catch (error) {
    res
      .status(500)
      .json({ success: false, message: "Không thể đặt địa chỉ mặc định" });
  }
});

router.delete("/:addressId", async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    const address = user?.addresses.id(req.params.addressId);
    if (!address)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy địa chỉ" });

    const wasDefault = address.isDefault;
    address.deleteOne();
    if (wasDefault && user.addresses.length > 0)
      user.addresses[0].isDefault = true;

    await user.save();
    res.json({ success: true, data: user.addresses });
  } catch (error) {
    res.status(500).json({ success: false, message: "Không thể xóa địa chỉ" });
  }
});

module.exports = router;
