const express = require("express");

const Supplier = require("../models/supplierModel");
const StockReceipt = require("../models/stockReceiptModel");

const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const router = express.Router();

// Xem / chọn nhà cung cấp khi lập phiếu: admin, manager, staff
// Thêm / sửa / ngừng hợp tác: admin, manager
const canView = requireRole("admin", "manager", "staff");
const canManage = requireRole("admin", "manager");

router.param("id", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(404).json({ success: false, message: "Không tìm thấy nhà cung cấp" });
  }
  next();
});

const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RX = /^[0-9+().\-\s]{8,20}$/;

// Sinh mã NCC0001...
const generateCode = async () => {
  const last = await Supplier.findOne({ code: /^NCC\d+$/ })
    .sort({ code: -1 })
    .select("code")
    .lean();
  const next = last ? parseInt(last.code.slice(3), 10) + 1 : 1;
  return `NCC${String(next).padStart(4, "0")}`;
};

// Chuẩn hóa + kiểm tra dữ liệu đầu vào; trả về { data } hoặc { error }
const sanitize = (body, { partial = false } = {}) => {
  const data = {};

  const str = (k) => {
    if (body[k] !== undefined) data[k] = String(body[k] ?? "").trim();
  };
  ["name", "contactName", "phone", "email", "address", "taxCode", "note"].forEach(str);

  if (!partial || data.name !== undefined) {
    if (!data.name) return { error: "Vui lòng nhập tên nhà cung cấp" };
  }
  if (data.phone && !PHONE_RX.test(data.phone)) {
    return { error: "Số điện thoại không hợp lệ" };
  }
  if (data.email && !EMAIL_RX.test(data.email)) {
    return { error: "Email không hợp lệ" };
  }
  return { data };
};

const duplicateName = (name, excludeId) =>
  Supplier.findOne({ name, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }).collation({
    locale: "vi",
    strength: 2,
  });

// =============================
// GET / - danh sách (kèm số phiếu đã nhập + tổng giá trị đã mua)
// query: search, active(true|false|all), sort(name|createdAt), page, limit
// =============================
router.get("/", verifyToken, canView, async (req, res) => {
  try {
    const { search, active, sort } = req.query;

    const filter = {};
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: rx }, { code: rx }, { phone: rx }, { contactName: rx }];
    }
    if (active === "true") filter.isActive = true;
    if (active === "false") filter.isActive = false;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 200);

    const sortSpec = sort === "name" ? { name: 1 } : { createdAt: -1 };

    const [items, total] = await Promise.all([
      Supplier.find(filter)
        .collation({ locale: "vi" })
        .sort({ ...sortSpec, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Supplier.countDocuments(filter),
    ]);

    // thống kê từ các phiếu ĐÃ NHẬP KHO của các NCC trong trang này
    const stats = await StockReceipt.aggregate([
      { $match: { status: "confirmed", supplier: { $in: items.map((s) => s._id) } } },
      {
        $group: {
          _id: "$supplier",
          receiptCount: { $sum: 1 },
          totalPurchased: { $sum: "$totalAmount" },
          lastReceiptDate: { $max: "$receiptDate" },
        },
      },
    ]);
    const byId = new Map(stats.map((s) => [String(s._id), s]));

    res.json({
      success: true,
      data: items.map((s) => {
        const st = byId.get(String(s._id));
        return {
          ...s,
          receiptCount: st?.receiptCount || 0,
          totalPurchased: st?.totalPurchased || 0,
          lastReceiptDate: st?.lastReceiptDate || null,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(Math.ceil(total / limit), 1),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================
// GET /:id
// =============================
router.get("/:id", verifyToken, canView, async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id).lean();
    if (!supplier) {
      return res.status(404).json({ success: false, message: "Không tìm thấy nhà cung cấp" });
    }
    res.json({ success: true, data: supplier });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================
// POST / - thêm nhà cung cấp (admin, manager)
// =============================
router.post("/", verifyToken, canManage, async (req, res) => {
  try {
    const { data, error } = sanitize(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    if (await duplicateName(data.name)) {
      return res.status(400).json({ success: false, message: "Tên nhà cung cấp đã tồn tại" });
    }

    let supplier;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        supplier = await Supplier.create({ ...data, code: await generateCode() });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern?.code && attempt < 2) continue;
        throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: "Thêm nhà cung cấp thành công",
      data: supplier,
    });
  } catch (error) {
    res
      .status(error.name === "ValidationError" ? 400 : 500)
      .json({ success: false, message: error.message });
  }
});

// =============================
// PUT /:id - sửa (admin, manager)
// Phiếu nhập cũ giữ nguyên tên NCC tại thời điểm lập phiếu (snapshot)
// =============================
router.put("/:id", verifyToken, canManage, async (req, res) => {
  try {
    const { data, error } = sanitize(req.body, { partial: true });
    if (error) return res.status(400).json({ success: false, message: error });

    if (data.name && (await duplicateName(data.name, req.params.id))) {
      return res.status(400).json({ success: false, message: "Tên nhà cung cấp đã tồn tại" });
    }

    const supplier = await Supplier.findByIdAndUpdate(req.params.id, data, {
      returnDocument: "after",
      runValidators: true,
    }).lean();

    if (!supplier) {
      return res.status(404).json({ success: false, message: "Không tìm thấy nhà cung cấp" });
    }

    res.json({ success: true, message: "Cập nhật nhà cung cấp thành công", data: supplier });
  } catch (error) {
    res
      .status(error.name === "ValidationError" ? 400 : 500)
      .json({ success: false, message: error.message });
  }
});

// =============================
// PATCH /:id/status - ngừng / mở lại hợp tác (admin, manager)
// =============================
router.patch("/:id/status", verifyToken, canManage, async (req, res) => {
  try {
    const { isActive } = req.body;
    if (typeof isActive !== "boolean") {
      return res
        .status(400)
        .json({ success: false, message: "isActive phải là true hoặc false" });
    }

    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { returnDocument: "after" },
    ).lean();

    if (!supplier) {
      return res.status(404).json({ success: false, message: "Không tìm thấy nhà cung cấp" });
    }

    res.json({
      success: true,
      message: isActive ? "Đã mở lại nhà cung cấp" : "Đã ngừng hợp tác với nhà cung cấp",
      data: supplier,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
