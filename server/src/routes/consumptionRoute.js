const express = require("express");

const Order = require("../models/orderModel");
const OrderConsumption = require("../models/orderConsumptionModel");
const StockTransaction = require("../models/stockTransactionModel");

const { CONSUMPTION_STATUSES } = OrderConsumption;

const { verifyToken, requireRole } = require("../middlewares/authMiddleware");
const service = require("../services/ingredientConsumptionService");

const router = express.Router();

const canUse = requireRole("admin", "manager", "staff");

const OBJECT_ID_RX = /^[a-f\d]{24}$/i;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// Các trạng thái đơn mà nguyên liệu đã/phải được trừ
const CONSUME_STATUSES = ["confirmed", "shipping", "done"];

router.param("orderId", (req, res, next, id) => {
  if (!OBJECT_ID_RX.test(id)) {
    return res.status(404).json({ success: false, message: "Không tìm thấy đơn hàng" });
  }
  next();
});

const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const sendError = (res, error) => {
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  res.status(status).json({
    success: false,
    message: error.message,
    ...(error.shortages ? { data: { shortages: error.shortages } } : {}),
  });
};

// =============================
// GET /summary - đếm theo trạng thái (cho cảnh báo)
// =============================
router.get("/summary", verifyToken, canUse, async (req, res) => {
  try {
    const entries = await Promise.all(
      CONSUMPTION_STATUSES.map(async (s) => [s, await OrderConsumption.countDocuments({ status: s })]),
    );
    res.json({ success: true, data: Object.fromEntries(entries) });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// GET / - lịch sử tiêu hao theo đơn hàng
// query: search (mã đơn / khách), status, type(pos|online), from, to, page, limit
// =============================
router.get("/", verifyToken, canUse, async (req, res) => {
  try {
    const { search, status, type, from, to } = req.query;

    const filter = {};

    if (CONSUMPTION_STATUSES.includes(status)) filter.status = status;
    if (type === "pos" || type === "online") filter.orderType = type;

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim().replace(/^#/, "")), "i");
      filter.$or = [{ orderCode: rx }, { customerName: rx }, { "lines.ingredientName": rx }];
    }

    const range = {};
    if (from && DATE_RX.test(from)) range.$gte = new Date(`${from}T00:00:00+07:00`);
    if (to && DATE_RX.test(to)) range.$lte = new Date(`${to}T23:59:59.999+07:00`);
    if (Object.keys(range).length) filter.createdAt = range;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

    const [rows, total] = await Promise.all([
      OrderConsumption.find(filter)
        .select("-lines.sources")
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      OrderConsumption.countDocuments(filter),
    ]);

    const data = rows.map(({ lines = [], shortages = [], missingRecipes = [], ...r }) => ({
      ...r,
      lineCount: lines.length,
      shortageCount: shortages.length,
      missingCount: missingRecipes.length,
    }));

    res.json({
      success: true,
      data,
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// GET /order/:orderId - tiêu hao nguyên liệu của 1 đơn
//   consumption: bản ghi đã trừ (hoặc null)
//   preview:     nhu cầu dự kiến + tồn hiện tại (khi chưa trừ xong)
//   transactions: các giao dịch kho sinh ra từ đơn
// =============================
router.get("/order/:orderId", verifyToken, canUse, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).lean();
    if (!order) return res.status(404).json({ success: false, message: "Không tìm thấy đơn hàng" });

    const [consumption, transactions] = await Promise.all([
      OrderConsumption.findOne({ order: order._id }).lean(),
      StockTransaction.find({ order: order._id }).sort({ createdAt: 1 }).lean(),
    ]);

    let preview = null;
    let previewError = null;

    if (!consumption || ["insufficient", "processing"].includes(consumption.status)) {
      try {
        preview = await service.previewOrder(order);
      } catch (e) {
        if (!(e instanceof service.ConsumptionError)) throw e;
        previewError = e.message;
      }
    }

    res.json({
      success: true,
      data: {
        order: {
          _id: order._id,
          code: service.orderCodeOf(order),
          type: service.isPosOrder(order) ? "pos" : "online",
          status: order.status,
          paymentStatus: order.paymentStatus,
          customerName: order.customerName,
          totalPrice: order.totalPrice,
          createdAt: order.createdAt,
          items: order.items.map((i) => ({
            name: i.name,
            size: i.size,
            quantity: i.quantity,
          })),
        },
        consumption,
        preview,
        previewError,
        transactions,
      },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// POST /order/:orderId/retry - trừ nguyên liệu lại (sau khi nhập thêm hàng / sửa định mức)
// Chỉ dành cho đơn đã xác nhận mà chưa trừ được nguyên liệu. An toàn khi gọi nhiều lần.
// =============================
router.post("/order/:orderId/retry", verifyToken, canUse, async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Không tìm thấy đơn hàng" });

    if (!CONSUME_STATUSES.includes(order.status)) {
      return res.status(409).json({
        success: false,
        message: "Chỉ trừ nguyên liệu cho đơn đã xác nhận. Hãy xác nhận đơn trước.",
      });
    }

    const actor = await service.getActor(req.user.id);
    const result = await service.consumeOrder(order, actor);

    res.json({
      success: true,
      message: result.already
        ? "Đơn hàng đã được trừ nguyên liệu trước đó"
        : "Đã trừ nguyên liệu cho đơn hàng",
      data: result.doc,
    });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
