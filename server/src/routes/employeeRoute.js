const express = require("express");

const bcrypt = require("bcryptjs");

const User = require("../models/userModel");

const {
  verifyToken,
  requireRole,
} = require("../middlewares/authMiddleware");
const revokeUserSessions = require("../utils/revokeUserSessions");

const router = express.Router();

// Quản lý nhân viên: admin và manager đều truy cập được
// (riêng việc đổi ROLE / phân quyền thì chỉ admin - xem route /:id/role bên dưới)
const canManageEmployees = requireRole("admin", "manager");

const MANAGEABLE_ROLES = ["staff", "manager"];

// =========================
// GET ALL STAFF + MANAGER
// (không trả về admin/khách hàng thường trong danh sách này)
// =========================

router.get(
  "/",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const staffs =
        await User.find({
          role: { $in: MANAGEABLE_ROLES },
        })
          .select("-password")
          .sort({ createdAt: -1 });

      res.json({
        success: true,
        data: staffs,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// GET ONE STAFF (phục vụ trang Sửa)
// =========================

router.get(
  "/:id",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const staff =
        await User.findOne({
          _id: req.params.id,
          role: { $in: MANAGEABLE_ROLES },
        }).select("-password");

      if (!staff) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy nhân viên",
        });
      }

      res.json({
        success: true,
        data: staff,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// CREATE STAFF
// - admin: được tạo role "staff" hoặc "manager"
// - manager: chỉ được tạo role "staff" (không được tạo thêm manager)
// =========================

router.post(
  "/",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const {
        name,
        email,
        password,
        phone,
        role,
        isActive,
      } = req.body;

      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng nhập đủ họ tên, email và mật khẩu",
        });
      }

      let targetRole = MANAGEABLE_ROLES.includes(role) ? role : "staff";

      // manager không được tự tạo thêm manager -> ép về staff
      if (req.user.role === "manager") {
        targetRole = "staff";
      }

      const exist =
        await User.findOne({ email });

      if (exist) {

        return res.status(400).json({
          success: false,
          message: "Email đã tồn tại",
        });

      }

      const hashedPassword =
        await bcrypt.hash(password, 10);

      const staff =
        await User.create({

          name,

          email,

          password: hashedPassword,

          phone: phone || "",

          role: targetRole,

          isActive: isActive === undefined ? true : isActive === "true" || isActive === true,

          isVerified: true,

        });

      const { password: _pw, ...staffData } = staff.toObject();

      res.json({
        success: true,
        message: "Tạo nhân viên thành công",
        data: staffData,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// UPDATE STAFF
// - admin/manager: sửa name, email, phone, isActive
// - role chỉ được đổi qua route /:id/role (chỉ admin)
// =========================

router.put(
  "/:id",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const target =
        await User.findById(req.params.id);

      if (!target) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy nhân viên",
        });
      }

      // Không cho sửa tài khoản admin qua trang quản lý nhân viên
      if (target.role === "admin") {
        return res.status(403).json({
          success: false,
          message: "Không thể chỉnh sửa tài khoản admin ở đây",
        });
      }

      // manager không được sửa thông tin của manager khác
      if (req.user.role === "manager" && target.role === "manager") {
        return res.status(403).json({
          success: false,
          message: "Bạn không có quyền chỉnh sửa quản trị viên khác",
        });
      }

      const {
        name,
        email,
        phone,
        isActive,
        password,
      } = req.body;

      const updateData = {};

      if (name !== undefined) updateData.name = name;
      if (email !== undefined) updateData.email = email;
      if (phone !== undefined) updateData.phone = phone;

      if (isActive !== undefined) {
        updateData.isActive = isActive === "true" || isActive === true;
      }

      if (password) {
        updateData.password = await bcrypt.hash(password, 10);
        await revokeUserSessions(target._id, req.app.get("io"));
      }

      const updated =
        await User.findByIdAndUpdate(

          req.params.id,

          updateData,

          {
            new: true,
          }

        ).select("-password");

      res.json({
        success: true,
        message: "Cập nhật thành công",
        data: updated,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// ĐỔI VAI TRÒ (PHÂN QUYỀN) - CHỈ ADMIN
// =========================

router.put(
  "/:id/role",
  verifyToken,
  requireRole("admin"),

  async (req, res) => {

    try {

      const { role } = req.body;

      if (!MANAGEABLE_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Vai trò không hợp lệ (chỉ staff hoặc manager)",
        });
      }

      const target =
        await User.findById(req.params.id);

      if (!target) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy nhân viên",
        });
      }

      if (target.role === "admin") {
        return res.status(403).json({
          success: false,
          message: "Không thể đổi vai trò của tài khoản admin",
        });
      }

      target.role = role;

      await target.save();

      const { password: _pw, ...data } = target.toObject();

      res.json({
        success: true,
        message: "Cập nhật vai trò thành công",
        data,
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// DELETE STAFF
// =========================

router.delete(
  "/:id",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const target =
        await User.findById(req.params.id);

      if (!target) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy nhân viên",
        });
      }

      if (target.role === "admin") {
        return res.status(403).json({
          success: false,
          message: "Không thể xóa tài khoản admin",
        });
      }

      if (req.user.role === "manager" && target.role === "manager") {
        return res.status(403).json({
          success: false,
          message: "Bạn không có quyền xóa quản trị viên khác",
        });
      }

      if (String(target._id) === String(req.user.id)) {
        return res.status(400).json({
          success: false,
          message: "Không thể tự xóa chính mình",
        });
      }

      await User.findByIdAndDelete(
        req.params.id
      );

      res.json({
        success: true,
        message: "Xóa nhân viên thành công",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

// =========================
// RESET PASSWORD
// =========================

router.put(
  "/reset-password/:id",
  verifyToken,
  canManageEmployees,

  async (req, res) => {

    try {

      const target =
        await User.findById(req.params.id);

      if (!target) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy nhân viên",
        });
      }

      if (target.role === "admin") {
        return res.status(403).json({
          success: false,
          message: "Không thể reset mật khẩu tài khoản admin",
        });
      }

      const { password } = req.body;

      if (!password || password.length < 6) {
        return res.status(400).json({
          success: false,
          message: "Mật khẩu tối thiểu 6 ký tự",
        });
      }

      const hashedPassword =
        await bcrypt.hash(password, 10);

      await revokeUserSessions(target._id, req.app.get("io"));
      await User.findByIdAndUpdate(

        req.params.id,

        {
          password: hashedPassword,
        }

      );

      res.json({
        success: true,
        message: "Reset mật khẩu thành công",
      });

    } catch (error) {

      res.status(500).json({
        success: false,
        message: error.message,
      });

    }

  }
);

module.exports = router;
