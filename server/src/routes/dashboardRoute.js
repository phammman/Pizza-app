const express = require("express");
const router = express.Router();

const Product = require("../models/productModel");
const Order = require("../models/orderModel");
const User = require("../models/userModel");
const Ingredient = require("../models/ingredientModel");
const OrderConsumption = require("../models/orderConsumptionModel");
const StockTransaction = require("../models/stockTransactionModel");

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
      })
        .select("totalPrice createdAt")
        .lean();

      const totalOrders = validOrders.length;

      const revenue = validOrders.reduce(
        (sum, order) => sum + order.totalPrice,
        0
      );

      const latestOrders = await Order.find()
        .select("customerName phone totalPrice status createdAt user")
        .populate("user", "name phone")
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

const parseReportDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? null
    : date;
};

const getPeriodKey = (date, groupBy, timezoneOffset) => {
  const localDate = new Date(date.getTime() + timezoneOffset * 60 * 1000);
  const year = localDate.getUTCFullYear();
  const month = String(localDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(localDate.getUTCDate()).padStart(2, "0");
  if (groupBy === "year") return String(year);
  if (groupBy === "month") return `${year}-${month}`;
  return `${year}-${month}-${day}`;
};

router.get(
  "/reports",
  verifyToken,
  canViewDashboard,
  async (req, res) => {
    try {
      const from = parseReportDate(req.query.from);
      const to = parseReportDate(req.query.to);
      const groupBy = ["day", "month", "year"].includes(req.query.groupBy)
        ? req.query.groupBy
        : "day";
      const timezoneOffset = Number(req.query.timezoneOffset || 0);

      if (
        !from ||
        !to ||
        from > to ||
        !Number.isInteger(timezoneOffset) ||
        Math.abs(timezoneOffset) > 840
      ) {
        return res.status(400).json({
          success: false,
          message: "Khoảng thời gian báo cáo không hợp lệ",
        });
      }

      const fromUtc = new Date(from.getTime() - timezoneOffset * 60 * 1000);
      const toExclusive = new Date(to.getTime() + 24 * 60 * 60 * 1000);
      toExclusive.setTime(toExclusive.getTime() - timezoneOffset * 60 * 1000);
      const dateFilter = { $gte: fromUtc, $lt: toExclusive };

      const [orders, ingredients, transactions] = await Promise.all([
        Order.find({ createdAt: dateFilter })
          .select("user items totalPrice itemSubtotal deliveryFee status paymentStatus customerName phone createdAt")
          .populate("user", "name email role")
          .populate("items.product", "name image")
          .sort({ createdAt: 1 })
          .lean(),
        Ingredient.find()
          .select("name code category unit quantity minStock importPrice isActive")
          .lean(),
        StockTransaction.find({ createdAt: dateFilter })
          .select("type change totalValue ingredientName unit createdAt")
          .lean(),
      ]);

      const validOrders = orders.filter((order) => order.status !== "cancelled");
      const validOrderIds = validOrders.map((order) => order._id);
      const consumptions = validOrderIds.length
        ? await OrderConsumption.find({
            order: { $in: validOrderIds },
            status: "deducted",
          })
            .select("order totalValue lines")
            .lean()
        : [];
      const consumptionByOrder = new Map(
        consumptions.map((consumption) => [
          String(consumption.order),
          consumption,
        ]),
      );

      const totals = {
        revenue: 0,
        productRevenue: 0,
        deliveryRevenue: 0,
        ingredientCost: 0,
        profit: 0,
        orders: validOrders.length,
        cancelledOrders: orders.length - validOrders.length,
      };
      const productMap = new Map();
      const customerMap = new Map();
      const ingredientUsage = new Map();
      const timeMap = new Map();
      const statusMap = new Map();

      for (const order of validOrders) {
        const orderRevenue = Number(order.totalPrice) || 0;
        const orderItems = order.items || [];
        const lineItemRevenue = orderItems.reduce(
          (sum, item) =>
            sum + (Number(item.price) || 0) * (Number(item.quantity) || 0),
          0,
        );
        const productRevenue = orderItems.length
          ? lineItemRevenue
          : Number(order.itemSubtotal) || 0;
        const deliveryRevenue =
          Number.isFinite(order.deliveryFee)
            ? order.deliveryFee
            : Math.max(0, orderRevenue - productRevenue);
        const consumption = consumptionByOrder.get(String(order._id));
        const ingredientCost = Number(consumption?.totalValue) || 0;
        const date = new Date(order.createdAt);
        const periodKey = getPeriodKey(date, groupBy, timezoneOffset);

        totals.revenue += orderRevenue;
        totals.productRevenue += productRevenue;
        totals.deliveryRevenue += deliveryRevenue;
        totals.ingredientCost += ingredientCost;
        totals.profit += productRevenue - ingredientCost;
        const status = order.status || "unknown";
        statusMap.set(status, (statusMap.get(status) || 0) + 1);

        const period = timeMap.get(periodKey) || {
          period: periodKey,
          revenue: 0,
          productRevenue: 0,
          ingredientCost: 0,
          profit: 0,
          orders: 0,
        };
        period.revenue += orderRevenue;
        period.productRevenue += productRevenue;
        period.ingredientCost += ingredientCost;
        period.profit += productRevenue - ingredientCost;
        period.orders += 1;
        timeMap.set(periodKey, period);

        for (const item of orderItems) {
          const productId = String(item.product?._id || item.product || item.name);
          const product = productMap.get(productId) || {
            id: productId,
            name: item.name || item.product?.name || "Sản phẩm",
            image: item.image || item.product?.image || "",
            quantity: 0,
            revenue: 0,
          };
          if (!product.image) {
            product.image = item.image || item.product?.image || "";
          }
          const quantity = Number(item.quantity) || 0;
          product.quantity += quantity;
          product.revenue += quantity * (Number(item.price) || 0);
          productMap.set(productId, product);
        }

        const user = order.user;
        if (user?.role === "user") {
          const customerId = String(user._id);
          const customer = customerMap.get(customerId) || {
            id: customerId,
            name: user.name || user.email || "Khách hàng",
            orders: 0,
            spending: 0,
          };
          customer.orders += 1;
          customer.spending += orderRevenue;
          customerMap.set(customerId, customer);
        }

        if (consumption) {
          for (const line of consumption.lines || []) {
            const ingredientId = String(line.ingredient);
            const usage = ingredientUsage.get(ingredientId) || {
              id: ingredientId,
              name: line.ingredientName || "Nguyên liệu",
              unit: line.unit || "",
              quantity: 0,
              cost: 0,
            };
            usage.quantity += Number(line.quantity) || 0;
            usage.cost += Number(line.value) || 0;
            ingredientUsage.set(ingredientId, usage);
          }
        }
      }

      const totalInventoryValue = ingredients.reduce(
        (sum, ingredient) =>
          sum + (Number(ingredient.quantity) || 0) * (Number(ingredient.importPrice) || 0),
        0,
      );
      const activeIngredients = ingredients.filter((ingredient) => ingredient.isActive !== false);
      const stock = {
        totalIngredients: ingredients.length,
        activeIngredients: activeIngredients.length,
        lowStock: activeIngredients.filter(
          (ingredient) => ingredient.quantity > 0 && ingredient.quantity <= ingredient.minStock,
        ).length,
        outOfStock: activeIngredients.filter((ingredient) => ingredient.quantity <= 0).length,
        inventoryValue: totalInventoryValue,
        importedValue: 0,
        exportedValue: 0,
        consumedIngredientCost: totals.ingredientCost,
        topConsumed: [...ingredientUsage.values()]
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 8),
        lowStockItems: activeIngredients
          .filter((ingredient) => ingredient.quantity <= ingredient.minStock)
          .sort((a, b) => a.quantity - b.quantity)
          .slice(0, 8)
          .map(({ _id, name, unit, quantity, minStock }) => ({
            id: String(_id),
            name,
            unit,
            quantity,
            minStock,
          })),
      };
      for (const transaction of transactions) {
        if (transaction.type === "import") {
          stock.importedValue += Number(transaction.totalValue) || 0;
        } else if (transaction.type === "export") {
          stock.exportedValue += Number(transaction.totalValue) || 0;
        }
      }

      const customerStats = [...customerMap.values()];
      const registeredCustomerCount = customerStats.length;
      const newCustomers = await User.countDocuments({
        role: "user",
        createdAt: dateFilter,
      });

      res.json({
        success: true,
        data: {
          period: { from: req.query.from, to: req.query.to, groupBy },
          summary: {
            ...totals,
            averageOrderValue: totals.orders ? totals.revenue / totals.orders : 0,
            cancellationRate: orders.length
              ? (totals.cancelledOrders / orders.length) * 100
              : 0,
            customers: registeredCustomerCount,
            repeatCustomers: customerStats.filter((customer) => customer.orders > 1).length,
            newCustomers,
            costCoverage: validOrders.length
              ? (consumptions.length / validOrders.length) * 100
              : 0,
          },
          ordersByStatus: [...statusMap].map(([status, count]) => ({ status, count })),
          performance: [...timeMap.values()].sort((a, b) =>
            a.period.localeCompare(b.period),
          ),
          topProducts: [...productMap.values()]
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 8),
          topCustomers: customerStats
            .sort((a, b) => b.spending - a.spending)
            .slice(0, 5),
          stock,
        },
      });
    } catch (error) {
      console.error("REPORT SUMMARY ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Không thể tải báo cáo thống kê",
      });
    }
  },
);

module.exports = router;