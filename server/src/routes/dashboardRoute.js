const express = require("express");
const router = express.Router();

const Product = require("../models/productModel");
const Order = require("../models/orderModel");
const User = require("../models/userModel");

const {
  verifyToken,
  requireRole,
} = require("../middlewares/authMiddleware");

// Trang chủ / Báo cáo: admin, manager, staff đều được xem
const canViewDashboard = requireRole("admin", "manager", "staff");

// =========================
// DASHBOARD STATS
// =========================
router.get(
  "/stats",
  verifyToken,
  canViewDashboard,

  async (req, res) => {

    try {

      const totalProducts = await Product.countDocuments();

      const totalUsers = await User.countDocuments();

      const validOrders = await Order.find({
        status: { $ne: "cancelled" },
      });

      const totalOrders = validOrders.length;

      const revenue = validOrders.reduce(
        (sum, order) => sum + order.totalPrice,
        0
      );

      const latestOrders = await Order.find({
        status: { $ne: "cancelled" },
      })
        .populate("user")
        .sort({ createdAt: -1 })
        .limit(5);

      // =========================
      // REVENUE BY DAY (7 ngày gần đây)
      // =========================
      const days = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

      const revenueByDay = Array.from({ length: 7 }, (_, i) => {
        const date = new Date();
        date.setDate(date.getDate() - (6 - i));
        return {
          day: `${date.getDate()}/${date.getMonth() + 1}`,
          dayOfWeek: days[date.getDay()],
          date: date.toDateString(),
          revenue: 0,
        };
      });

      validOrders.forEach((order) => {
        const orderDate = new Date(order.createdAt).toDateString();
        const target = revenueByDay.find((d) => d.date === orderDate);
        if (target) target.revenue += order.totalPrice;
      });

      res.json({
        success: true,
        data: {
          totalProducts,
          totalOrders,
          totalUsers,
          revenue,
          latestOrders,
          revenueByDay,
        },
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