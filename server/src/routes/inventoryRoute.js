const express = require("express");

const Ingredient = require("../models/ingredientModel");
const StockTransaction = require("../models/stockTransactionModel");
const User = require("../models/userModel");

const { INGREDIENT_CATEGORIES } = Ingredient;
const { TRANSACTION_TYPES } = StockTransaction;

const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const router = express.Router();

// =============================
// PHÂN QUYỀN
// - Xem kho / lịch sử:             admin, manager, staff
// - Nhập kho / xuất kho:           admin, manager, staff (nhân viên bếp cần ghi nhận)
// - Thêm/sửa/khóa nguyên liệu,
//   điều chỉnh tồn kho:            admin, manager
// =============================
const canView = requireRole("admin", "manager", "staff");
const canOperate = requireRole("admin", "manager", "staff");
const canManage = requireRole("admin", "manager");

const { round3, computeStatus } = Ingredient;

// =============================
// HELPERS
// =============================

const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toNumber = (v) => {
  if (v === "" || v === null || v === undefined) return NaN;
  return Number(v);
};

const parsePage = (query, defaultLimit = 10, maxLimit = 200) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(query.limit, 10) || defaultLimit, 1),
    maxLimit,
  );
  return { page, limit, skip: (page - 1) * limit };
};

// Gắn status + giá trị tồn vào object ingredient (lean)
const decorate = ({ appliedReceipts, appliedOrders, ...ing }) => ({
  ...ing,
  status: computeStatus(ing.quantity, ing.minStock),
  stockValue: Math.round((ing.quantity || 0) * (ing.importPrice || 0)),
});

// Lọc theo status bằng $expr (so sánh quantity với minStock cùng 1 document)
const statusFilter = (status) => {
  if (status === "out_of_stock") return { quantity: { $lte: 0 } };
  if (status === "low_stock") {
    return {
      $expr: {
        $and: [{ $gt: ["$quantity", 0] }, { $lte: ["$quantity", "$minStock"] }],
      },
    };
  }
  if (status === "in_stock") {
    return { $expr: { $gt: ["$quantity", "$minStock"] } };
  }
  return null;
};

// Sinh mã NL0001, NL0002... (có retry khi trùng do tạo đồng thời)
const generateCode = async () => {
  const last = await Ingredient.findOne({ code: /^NL\d+$/ })
    .sort({ code: -1 })
    .select("code")
    .lean();

  const next = last ? parseInt(last.code.slice(2), 10) + 1 : 1;
  return `NL${String(next).padStart(4, "0")}`;
};

// Lấy tên người thực hiện từ token (JWT chỉ chứa id + role)
const getActor = async (req) => {
  const user = await User.findById(req.user.id).select("name email").lean();
  return {
    id: req.user.id,
    name: user?.name || user?.email || "Không xác định",
  };
};

// Ghi 1 giao dịch kho, đồng thời cập nhật tồn kho theo kiểu atomic.
// Không dùng Mongo transaction (standalone MongoDB không hỗ trợ) nên:
//  - cập nhật tồn bằng findOneAndUpdate có điều kiện (chống xuất âm / ghi đè)
//  - nếu ghi lịch sử lỗi thì hoàn tác phần tồn kho vừa đổi
const applyStockChange = async ({
  ingredient, // document lấy ra trước đó (dùng cho điều kiện + snapshot)
  type,
  change, // có dấu
  unitPrice,
  reason,
  note,
  supplier,
  actor,
}) => {
  const filter = { _id: ingredient._id, isActive: true };
  const update = { $inc: { quantity: change } };

  if (type === "export") {
    filter.quantity = { $gte: Math.abs(change) }; // không cho xuất quá tồn
  } else if (type === "adjust") {
    filter.quantity = ingredient.quantity; // optimistic lock: tồn chưa bị đổi
  }

  if (type === "import" && unitPrice > 0) {
    update.$set = { importPrice: unitPrice };
    if (supplier) update.$set.supplier = supplier;
  }

  const updated = await Ingredient.findOneAndUpdate(filter, update, {
    returnDocument: "after",
  });

  if (!updated) return null; // tồn đã thay đổi / không đủ hàng / vừa bị khóa

  const quantityAfter = round3(updated.quantity);
  const quantityBefore = round3(quantityAfter - change);
  const price = type === "import" ? unitPrice : ingredient.importPrice;

  try {
    const tx = await StockTransaction.create({
      ingredient: updated._id,
      ingredientName: updated.name,
      ingredientCode: updated.code,
      unit: updated.unit,
      type,
      change,
      quantityBefore,
      quantityAfter,
      unitPrice: price || 0,
      totalValue: Math.round(Math.abs(change) * (price || 0)),
      reason: reason || "",
      note: note || "",
      supplier: supplier || "",
      createdBy: actor.id,
      createdByName: actor.name,
    });

    return { ingredient: updated, transaction: tx };
  } catch (err) {
    // hoàn tác tồn kho để dữ liệu không lệch với lịch sử
    await Ingredient.updateOne({ _id: updated._id }, { $inc: { quantity: -change } });
    throw err;
  }
};

// =============================
// GET /meta - danh mục dùng cho form/lọc (đồng bộ FE-BE)
// =============================
router.get("/meta", verifyToken, canView, (req, res) => {
  res.json({
    success: true,
    data: {
      categories: INGREDIENT_CATEGORIES,
      units: Ingredient.schema.path("unit").enumValues,
      transactionTypes: TRANSACTION_TYPES,
    },
  });
});

// =============================
// GET /stats - số liệu dashboard tổng quan
// =============================
router.get("/stats", verifyToken, canView, async (req, res) => {
  try {
    const [totals] = await Ingredient.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: { $sum: { $cond: ["$isActive", 1, 0] } },
          totalValue: { $sum: { $multiply: ["$quantity", "$importPrice"] } },
          outOfStock: {
            $sum: {
              $cond: [
                { $and: ["$isActive", { $lte: ["$quantity", 0] }] },
                1,
                0,
              ],
            },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    "$isActive",
                    { $gt: ["$quantity", 0] },
                    { $lte: ["$quantity", "$minStock"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
    ]);

    const byCategory = await Ingredient.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          value: { $sum: { $multiply: ["$quantity", "$importPrice"] } },
        },
      },
      { $sort: { value: -1 } },
    ]);

    // Nguyên liệu cần nhập thêm (đang dùng, hết hoặc dưới mức tối thiểu)
    const alerts = await Ingredient.find({
      isActive: true,
      $expr: { $lte: ["$quantity", "$minStock"] },
    })
      .sort({ quantity: 1 })
      .limit(10)
      .lean();

    // Biến động 7 ngày gần nhất (theo giờ Việt Nam, UTC+7)
    const VN_OFFSET = 7 * 3600 * 1000;
    const vnNow = new Date(Date.now() + VN_OFFSET);
    const dayKeys = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(vnNow.getTime() - (6 - i) * 86400000);
      return d.toISOString().slice(0, 10);
    });
    const since = new Date(`${dayKeys[0]}T00:00:00+07:00`);

    const movementRaw = await StockTransaction.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: {
            day: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt",
                timezone: "Asia/Ho_Chi_Minh",
              },
            },
            type: "$type",
          },
          value: { $sum: "$totalValue" },
          count: { $sum: 1 },
        },
      },
    ]);

    const movement = dayKeys.map((key) => {
      const [, m, d] = key.split("-");
      const row = { day: `${parseInt(d, 10)}/${parseInt(m, 10)}`, import: 0, export: 0, adjust: 0 };
      movementRaw
        .filter((r) => r._id.day === key)
        .forEach((r) => {
          row[r._id.type] = r.value;
        });
      return row;
    });

    const recentTransactions = await StockTransaction.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    res.json({
      success: true,
      data: {
        totalIngredients: totals?.total || 0,
        activeIngredients: totals?.active || 0,
        inactiveIngredients: (totals?.total || 0) - (totals?.active || 0),
        lowStock: totals?.lowStock || 0,
        outOfStock: totals?.outOfStock || 0,
        totalValue: Math.round(totals?.totalValue || 0),
        byCategory: byCategory.map((c) => ({
          category: c._id,
          count: c.count,
          value: Math.round(c.value),
        })),
        alerts: alerts.map(decorate),
        movement,
        recentTransactions,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================
// GET /ingredients - danh sách + tìm kiếm + lọc + phân trang
// query: search, category, status(in_stock|low_stock|out_of_stock),
//        active(true|false|all), sort, order, page, limit
// =============================
router.get("/ingredients", verifyToken, canView, async (req, res) => {
  try {
    const { search, category, status, active, sort, order } = req.query;

    const filter = {};
    const and = [];

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: rx }, { code: rx }, { supplier: rx }];
    }

    if (category && INGREDIENT_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    if (active === "true") filter.isActive = true;
    if (active === "false") filter.isActive = false;

    const sf = statusFilter(status);
    if (sf) {
      // "Sắp hết/Hết hàng/Còn hàng" chỉ có ý nghĩa với nguyên liệu đang dùng
      filter.isActive = true;
      and.push(sf);
    }
    if (and.length) filter.$and = and;

    const SORTABLE = {
      name: "name",
      quantity: "quantity",
      importPrice: "importPrice",
      createdAt: "createdAt",
      updatedAt: "updatedAt",
    };
    const sortField = SORTABLE[sort] || "createdAt";
    const sortDir = order === "asc" ? 1 : order === "desc" ? -1 : sortField === "name" ? 1 : -1;

    const { page, limit, skip } = parsePage(req.query);

    const [items, total] = await Promise.all([
      Ingredient.find(filter)
        .collation({ locale: "vi" })
        .sort({ [sortField]: sortDir, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Ingredient.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items.map(decorate),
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
// GET /ingredients/:id - chi tiết + 10 giao dịch gần nhất
// =============================
router.get("/ingredients/:id", verifyToken, canView, async (req, res) => {
  try {
    const ing = await Ingredient.findById(req.params.id).lean();

    if (!ing) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy nguyên liệu" });
    }

    const transactions = await StockTransaction.find({ ingredient: ing._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({ success: true, data: { ...decorate(ing), transactions } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================
// POST /ingredients - thêm nguyên liệu (admin, manager)
// Nếu có tồn đầu kỳ (quantity > 0) sẽ ghi 1 giao dịch nhập "Tồn đầu kỳ"
// =============================
router.post("/ingredients", verifyToken, canManage, async (req, res) => {
  try {
    const { name, category, unit, quantity, minStock, importPrice, supplier, note } =
      req.body;

    if (!name || !name.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Vui lòng nhập tên nguyên liệu" });
    }

    if (!unit) {
      return res
        .status(400)
        .json({ success: false, message: "Vui lòng chọn đơn vị tính" });
    }

    const initialQty = quantity === undefined || quantity === "" ? 0 : toNumber(quantity);
    const min = minStock === undefined || minStock === "" ? 0 : toNumber(minStock);
    const price = importPrice === undefined || importPrice === "" ? 0 : toNumber(importPrice);

    if ([initialQty, min, price].some((n) => !Number.isFinite(n) || n < 0)) {
      return res.status(400).json({
        success: false,
        message: "Số lượng, tồn tối thiểu và giá nhập phải là số không âm",
      });
    }

    const duplicate = await Ingredient.findOne({ name: name.trim() }).collation({
      locale: "vi",
      strength: 2,
    });

    if (duplicate) {
      return res
        .status(400)
        .json({ success: false, message: "Tên nguyên liệu đã tồn tại" });
    }

    // tạo với tồn = 0, tồn đầu kỳ được ghi qua giao dịch để lịch sử đầy đủ
    let ingredient;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        ingredient = await Ingredient.create({
          code: await generateCode(),
          name: name.trim(),
          category,
          unit,
          quantity: 0,
          minStock: round3(min),
          importPrice: Math.round(price),
          supplier,
          note,
        });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern?.code && attempt < 2) continue;
        throw err;
      }
    }

    if (initialQty > 0) {
      const actor = await getActor(req);
      const result = await applyStockChange({
        ingredient,
        type: "import",
        change: round3(initialQty),
        unitPrice: Math.round(price),
        reason: "Tồn đầu kỳ",
        note: "",
        supplier: supplier || "",
        actor,
      });
      if (result) ingredient = result.ingredient;
    }

    res.status(201).json({
      success: true,
      message: "Thêm nguyên liệu thành công",
      data: decorate(ingredient.toObject()),
    });
  } catch (error) {
    const isValidation = error.name === "ValidationError";
    res
      .status(isValidation ? 400 : 500)
      .json({ success: false, message: error.message });
  }
});

// =============================
// PUT /ingredients/:id - sửa thông tin (admin, manager)
// Không sửa quantity ở đây - dùng giao dịch kho
// =============================
router.put("/ingredients/:id", verifyToken, canManage, async (req, res) => {
  try {
    const ing = await Ingredient.findById(req.params.id);

    if (!ing) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy nguyên liệu" });
    }

    const { name, category, unit, minStock, importPrice, supplier, note } = req.body;

    if (name !== undefined) {
      if (!name.trim()) {
        return res
          .status(400)
          .json({ success: false, message: "Tên nguyên liệu không được để trống" });
      }

      const duplicate = await Ingredient.findOne({
        name: name.trim(),
        _id: { $ne: ing._id },
      }).collation({ locale: "vi", strength: 2 });

      if (duplicate) {
        return res
          .status(400)
          .json({ success: false, message: "Tên nguyên liệu đã tồn tại" });
      }

      ing.name = name.trim();
    }

    if (category !== undefined) ing.category = category;
    if (unit !== undefined) ing.unit = unit;
    if (supplier !== undefined) ing.supplier = supplier;
    if (note !== undefined) ing.note = note;

    if (minStock !== undefined) {
      const n = toNumber(minStock);
      if (!Number.isFinite(n) || n < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Tồn tối thiểu phải là số không âm" });
      }
      ing.minStock = round3(n);
    }

    if (importPrice !== undefined) {
      const n = toNumber(importPrice);
      if (!Number.isFinite(n) || n < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Giá nhập phải là số không âm" });
      }
      ing.importPrice = Math.round(n);
    }

    await ing.save();

    res.json({
      success: true,
      message: "Cập nhật nguyên liệu thành công",
      data: decorate(ing.toObject()),
    });
  } catch (error) {
    const isValidation = error.name === "ValidationError";
    res
      .status(isValidation ? 400 : 500)
      .json({ success: false, message: error.message });
  }
});

// =============================
// PATCH /ingredients/:id/status - khóa / mở khóa (admin, manager)
// body: { isActive: boolean }
// =============================
router.patch("/ingredients/:id/status", verifyToken, canManage, async (req, res) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res
        .status(400)
        .json({ success: false, message: "isActive phải là true hoặc false" });
    }

    const ing = await Ingredient.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { returnDocument: "after" },
    ).lean();

    if (!ing) {
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy nguyên liệu" });
    }

    res.json({
      success: true,
      message: isActive
        ? "Đã mở khóa nguyên liệu"
        : "Đã ngừng sử dụng nguyên liệu",
      data: decorate(ing),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// =============================
// POST /ingredients/:id/transactions - nhập / xuất / điều chỉnh tồn kho
// body:
//   import: { type, quantity, unitPrice?, supplier?, reason?, note? }
//   export: { type, quantity, reason?, note? }
//   adjust: { type, newQuantity, reason?, note? }   (chỉ admin, manager)
// =============================
router.post(
  "/ingredients/:id/transactions",
  verifyToken,
  canOperate,
  async (req, res) => {
    try {
      const { type, quantity, newQuantity, unitPrice, supplier, reason, note } =
        req.body;

      if (!TRANSACTION_TYPES.includes(type)) {
        return res
          .status(400)
          .json({ success: false, message: "Loại giao dịch không hợp lệ" });
      }

      if (type === "adjust" && !["admin", "manager"].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Chỉ quản trị viên mới được điều chỉnh tồn kho",
        });
      }

      const ing = await Ingredient.findById(req.params.id);

      if (!ing) {
        return res
          .status(404)
          .json({ success: false, message: "Không tìm thấy nguyên liệu" });
      }

      if (!ing.isActive) {
        return res.status(409).json({
          success: false,
          message: "Nguyên liệu đã ngừng sử dụng, không thể thay đổi tồn kho",
        });
      }

      let change;
      let price = 0;

      if (type === "import" || type === "export") {
        const qty = toNumber(quantity);

        if (!Number.isFinite(qty) || qty <= 0) {
          return res
            .status(400)
            .json({ success: false, message: "Số lượng phải lớn hơn 0" });
        }

        if (type === "export" && qty > ing.quantity) {
          return res.status(400).json({
            success: false,
            message: `Tồn kho không đủ (hiện còn ${round3(ing.quantity)} ${ing.unit})`,
          });
        }

        change = type === "import" ? round3(qty) : -round3(qty);
      } else {
        const target = toNumber(newQuantity);

        if (!Number.isFinite(target) || target < 0) {
          return res.status(400).json({
            success: false,
            message: "Số lượng sau điều chỉnh phải là số không âm",
          });
        }

        change = round3(target - ing.quantity);

        if (change === 0) {
          return res.status(400).json({
            success: false,
            message: "Số lượng điều chỉnh trùng với tồn kho hiện tại",
          });
        }

        if (!reason || !reason.trim()) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng nhập lý do điều chỉnh",
          });
        }
      }

      if (type === "import" && unitPrice !== undefined && unitPrice !== "") {
        price = toNumber(unitPrice);
        if (!Number.isFinite(price) || price < 0) {
          return res
            .status(400)
            .json({ success: false, message: "Đơn giá nhập phải là số không âm" });
        }
        price = Math.round(price);
      } else if (type === "import") {
        price = ing.importPrice;
      }

      const actor = await getActor(req);

      const result = await applyStockChange({
        ingredient: ing,
        type,
        change,
        unitPrice: price,
        reason,
        note,
        supplier,
        actor,
      });

      if (!result) {
        return res.status(409).json({
          success: false,
          message:
            "Tồn kho vừa được thay đổi bởi người khác hoặc không đủ hàng, vui lòng thử lại",
        });
      }

      res.status(201).json({
        success: true,
        message:
          type === "import"
            ? "Nhập kho thành công"
            : type === "export"
              ? "Xuất kho thành công"
              : "Điều chỉnh tồn kho thành công",
        data: {
          ingredient: decorate(result.ingredient.toObject()),
          transaction: result.transaction,
        },
      });
    } catch (error) {
      const isValidation = error.name === "ValidationError";
      res
        .status(isValidation ? 400 : 500)
        .json({ success: false, message: error.message });
    }
  },
);

// =============================
// GET /transactions - lịch sử nhập/xuất/điều chỉnh
// query: search, type, ingredient, from, to (YYYY-MM-DD), page, limit
// =============================
router.get("/transactions", verifyToken, canView, async (req, res) => {
  try {
    const { search, type, ingredient, from, to } = req.query;

    const filter = {};

    if (TRANSACTION_TYPES.includes(type)) filter.type = type;

    if (ingredient && /^[a-f\d]{24}$/i.test(ingredient)) {
      filter.ingredient = ingredient;
    }

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { ingredientName: rx },
        { ingredientCode: rx },
        { reason: rx },
        { receiptCode: rx },
        { orderCode: rx },
        { batchNumber: rx },
        { createdByName: rx },
      ];
    }

    // from/to theo ngày Việt Nam (UTC+7), "to" gồm cả ngày cuối
    const dateRx = /^\d{4}-\d{2}-\d{2}$/;
    const range = {};
    if (from && dateRx.test(from)) range.$gte = new Date(`${from}T00:00:00+07:00`);
    if (to && dateRx.test(to)) range.$lte = new Date(`${to}T23:59:59.999+07:00`);
    if (Object.keys(range).length) filter.createdAt = range;

    const { page, limit, skip } = parsePage(req.query, 15);

    const [items, total] = await Promise.all([
      StockTransaction.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      StockTransaction.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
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

module.exports = router;
