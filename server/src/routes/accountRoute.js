const express = require("express");
const bcrypt = require("bcryptjs");

const User = require("../models/userModel");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware");
const revokeUserSessions = require("../utils/revokeUserSessions");

const router = express.Router();
const publicFields = "-password -otpCode -otpExpire";

const addActivity = (user, action) => {
  user.activityLog = [
    ...(user.activityLog || []),
    { action, createdAt: new Date() },
  ].slice(-20);
};

router.use(verifyToken, requireAdmin);

router.get("/", async (req, res) => {
  try {
    const users = await User.find({})
      .select(publicFields)
      .sort({ createdAt: -1 });
    res.json({ success: true, data: users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, email, password, role = "user", phone = "" } = req.body;

    if (!name || !email || !password) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Vui lòng nhập đủ họ tên, email và mật khẩu",
        });
    }

    if (!["user", "staff", "manager", "admin"].includes(role)) {
      return res
        .status(400)
        .json({ success: false, message: "Vai trò không hợp lệ" });
    }

    if (await User.findOne({ email: email.trim().toLowerCase() })) {
      return res
        .status(400)
        .json({ success: false, message: "Email đã tồn tại" });
    }

    const user = new User({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password: await bcrypt.hash(password, 10),
      role,
    });
    addActivity(user, "Tài khoản được tạo bởi quản trị viên");
    await user.save();

    res
      .status(201)
      .json({
        success: true,
        data: await User.findById(user._id).select(publicFields),
      });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(publicFields);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { name, email, phone = "", role } = req.body;
    if (role && !["user", "staff", "manager", "admin"].includes(role)) {
      return res
        .status(400)
        .json({ success: false, message: "Vai trò không hợp lệ" });
    }

    const user = await User.findById(req.params.id);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    if (email && email.trim().toLowerCase() !== user.email) {
      const exists = await User.findOne({
        email: email.trim().toLowerCase(),
        _id: { $ne: user._id },
      });
      if (exists)
        return res
          .status(400)
          .json({ success: false, message: "Email đã tồn tại" });
      user.email = email.trim().toLowerCase();
    }
    user.name = name?.trim() || user.name;
    user.phone = phone.trim();
    if (role) user.role = role;
    addActivity(user, "Thông tin tài khoản được cập nhật");
    await user.save();
    res.json({
      success: true,
      data: await User.findById(user._id).select(publicFields),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    if (user._id.toString() === req.user.id) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Không thể khóa tài khoản đang đăng nhập",
        });
    }
    user.isActive = !user.isActive;
    addActivity(
      user,
      user.isActive ? "Tài khoản được mở khóa" : "Tài khoản bị khóa",
    );
    await user.save();
    res.json({ success: true, data: user.isActive });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/:id/password", async (req, res) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res
        .status(400)
        .json({ success: false, message: "Mật khẩu phải có ít nhất 6 ký tự" });
    }
    const user = await User.findById(req.params.id);
    if (!user)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy tài khoản" });
    user.password = await bcrypt.hash(password, 10);
    addActivity(user, "Mật khẩu được đặt lại bởi quản trị viên");
    await revokeUserSessions(user._id, req.app.get("io"));
    await user.save();
    res.json({ success: true, message: "Đặt lại mật khẩu thành công" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
