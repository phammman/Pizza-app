const express = require("express");
const Ingredient = require("../models/ingredientModel");
const Supplier = require("../models/supplierModel");
const StockReceipt = require("../models/stockReceiptModel");
const StockTransaction = require("../models/stockTransactionModel");
const User = require("../models/userModel");

const { RECEIPT_STATUSES } = StockReceipt;
const { round3 } = Ingredient;

const { verifyToken, requireRole } = require("../middlewares/authMiddleware");

const router = express.Router();

// =============================
// PHÂN QUYỀN
// - Xem / lập phiếu / xác nhận nhập kho:  admin, manager, staff
// - Sửa / hủy phiếu NHÁP:                 admin, manager (staff chỉ phiếu do mình tạo)
// =============================
const canUse = requireRole("admin", "manager", "staff");

// Phiếu "processing" quá lâu (server lỗi giữa chừng) thì cho phép xác nhận lại
const STALE_MS = 60 * 1000;

const OBJECT_ID_RX = /^[a-f\d]{24}$/i;
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// =============================
// HELPERS
// =============================

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    Object.assign(this, extra);
  }
}

const escapeRegex = (s = "") => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toNumber = (v) => {
  if (v === "" || v === null || v === undefined) return NaN;
  return Number(v);
};

const VN_OFFSET = 7 * 3600 * 1000;
const vnToday = () => new Date(Date.now() + VN_OFFSET).toISOString().slice(0, 10);

// "YYYY-MM-DD" (giờ VN) -> Date 00:00 VN; null nếu không hợp lệ (vd 2026-02-31)
const parseDay = (s) => {
  if (typeof s !== "string" || !DATE_RX.test(s)) return null;
  const d = new Date(`${s}T00:00:00+07:00`);
  if (isNaN(d.getTime())) return null;
  const back = new Date(d.getTime() + VN_OFFSET).toISOString().slice(0, 10);
  return back === s ? d : null;
};

router.param("id", (req, res, next, id) => {
  if (!OBJECT_ID_RX.test(id)) {
    return res.status(404).json({ success: false, message: "Không tìm thấy phiếu nhập" });
  }
  next();
});

const getActor = async (req) => {
  const user = await User.findById(req.user.id).select("name email").lean();
  return { id: req.user.id, name: user?.name || user?.email || "Không xác định" };
};

const sendError = (res, error) => {
  const status = error.status || (error.name === "ValidationError" ? 400 : 500);
  res.status(status).json({
    success: false,
    message: error.message,
    ...(error.data ? { data: error.data } : {}),
  });
};

// Sinh mã PN000001... (retry khi trùng do tạo đồng thời)
const generateCode = async () => {
  const last = await StockReceipt.findOne({ code: /^PN\d+$/ })
    .sort({ code: -1 })
    .select("code")
    .lean();
  const next = last ? parseInt(last.code.slice(2), 10) + 1 : 1;
  return `PN${String(next).padStart(6, "0")}`;
};

// Kiểm tra phần đầu phiếu (NCC, ngày nhập, người nhập)
const validateHeader = async (body, actor) => {
  const { supplier: supplierId, receiptDate, receivedBy, note } = body;

  if (!OBJECT_ID_RX.test(String(supplierId || ""))) {
    throw new HttpError(400, "Vui lòng chọn nhà cung cấp");
  }
  const supplier = await Supplier.findById(supplierId).lean();
  if (!supplier) throw new HttpError(400, "Nhà cung cấp không tồn tại");
  if (!supplier.isActive) {
    throw new HttpError(400, `Nhà cung cấp "${supplier.name}" đã ngừng hợp tác, vui lòng chọn nhà cung cấp khác`);
  }

  const day = parseDay(receiptDate);
  if (!day) throw new HttpError(400, "Ngày nhập không hợp lệ");
  if (receiptDate > vnToday()) throw new HttpError(400, "Ngày nhập không được ở tương lai");

  const receiver = String(receivedBy ?? "").trim() || actor.name;

  return {
    supplier: supplier._id,
    supplierName: supplier.name,
    supplierPhone: supplier.phone || "",
    receiptDate: day,
    receivedBy: receiver.slice(0, 100),
    note: String(note ?? "").trim().slice(0, 500),
  };
};

// Chuẩn hóa các dòng nguyên liệu. Thành tiền luôn do server tính.
const buildItems = async (rawItems, receiptDateStr) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new HttpError(400, "Phiếu nhập phải có ít nhất 1 nguyên liệu");
  }
  if (rawItems.length > 100) {
    throw new HttpError(400, "Một phiếu nhập tối đa 100 dòng nguyên liệu");
  }

  const ids = rawItems.map((r) => String(r?.ingredient || ""));
  if (ids.some((id) => !OBJECT_ID_RX.test(id))) {
    throw new HttpError(400, "Có dòng chưa chọn nguyên liệu");
  }

  const found = await Ingredient.find({ _id: { $in: ids } }).lean();
  const map = new Map(found.map((i) => [String(i._id), i]));

  let totalAmount = 0;

  const items = rawItems.map((row, idx) => {
    const n = idx + 1;
    const ing = map.get(String(row.ingredient));

    if (!ing) throw new HttpError(400, `Dòng ${n}: nguyên liệu không tồn tại`);
    if (!ing.isActive) {
      throw new HttpError(400, `Dòng ${n}: "${ing.name}" đã ngừng sử dụng, không thể nhập kho`);
    }

    const quantity = round3(toNumber(row.quantity));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new HttpError(400, `Dòng ${n} (${ing.name}): số lượng phải lớn hơn 0`);
    }
    if (quantity > 1e7) {
      throw new HttpError(400, `Dòng ${n} (${ing.name}): số lượng quá lớn`);
    }

    const price = toNumber(row.unitPrice);
    if (!Number.isFinite(price) || price < 0) {
      throw new HttpError(400, `Dòng ${n} (${ing.name}): đơn giá phải là số không âm`);
    }
    const unitPrice = Math.round(price);
    const amount = Math.round(quantity * unitPrice);

    let expiryDate = null;
    if (row.expiryDate) {
      expiryDate = parseDay(String(row.expiryDate));
      if (!expiryDate) {
        throw new HttpError(400, `Dòng ${n} (${ing.name}): hạn sử dụng không hợp lệ`);
      }
      if (String(row.expiryDate) < receiptDateStr) {
        throw new HttpError(400, `Dòng ${n} (${ing.name}): hạn sử dụng trước ngày nhập`);
      }
    }

    totalAmount += amount;

    return {
      ingredient: ing._id,
      ingredientName: ing.name,
      ingredientCode: ing.code,
      unit: ing.unit, // đơn vị luôn theo nguyên liệu, không quy đổi
      quantity,
      unitPrice,
      amount,
      batchNumber: String(row.batchNumber ?? "").trim().slice(0, 50),
      expiryDate,
      note: String(row.note ?? "").trim().slice(0, 200),
    };
  });

  return { items, totalAmount };
};

// =============================
// CỘNG TỒN KHO CHO 1 DÒNG PHIẾU - IDEMPOTENT
//
// Không dùng Mongo transaction (MongoDB đơn lẻ không hỗ trợ). Thay vào đó:
//  1) $inc quantity và $push dấu vết "<receiptId>:<itemId>" trong CÙNG 1 lệnh atomic,
//     với điều kiện dấu vết CHƯA có -> mỗi dòng chỉ cộng tối đa 1 lần dù bị gọi lại.
//  2) Lịch sử kho ghi bằng upsert theo (receipt, receiptItem) + unique index
//     -> mỗi dòng chỉ có tối đa 1 giao dịch.
// Nếu server chết giữa 2 bước, gọi lại sẽ bỏ qua bước đã làm và làm nốt bước còn thiếu.
// =============================
const applyItem = async (receipt, item, actor) => {
  const key = `${receipt._id}:${item._id}`;

  const update = {
    $inc: { quantity: item.quantity },
    $push: { appliedReceipts: { $each: [key], $slice: -300 } },
  };
  const set = {};
  if (item.unitPrice > 0) set.importPrice = item.unitPrice;
  if (receipt.supplierName) set.supplier = receipt.supplierName;
  if (Object.keys(set).length) update.$set = set;

  const updated = await Ingredient.findOneAndUpdate(
    { _id: item.ingredient, appliedReceipts: { $ne: key } },
    update,
    { returnDocument: "after" },
  );

  let quantityAfter;

  if (updated) {
    quantityAfter = round3(updated.quantity);
  } else {
    // không khớp điều kiện: hoặc đã cộng ở lần trước, hoặc nguyên liệu không tồn tại
    const current = await Ingredient.findOne({
      _id: item.ingredient,
      appliedReceipts: key,
    })
      .select("quantity")
      .lean();

    if (!current) {
      throw new Error(`Không tìm thấy nguyên liệu "${item.ingredientName}"`);
    }
    quantityAfter = round3(current.quantity); // đã cộng trước đó, lấy tồn hiện tại
  }

  const quantityBefore = round3(quantityAfter - item.quantity);

  try {
    await StockTransaction.updateOne(
      { receipt: receipt._id, receiptItem: item._id },
      {
        $setOnInsert: {
          ingredient: item.ingredient,
          ingredientName: item.ingredientName,
          ingredientCode: item.ingredientCode,
          unit: item.unit,
          type: "import",
          change: item.quantity,
          quantityBefore,
          quantityAfter,
          unitPrice: item.unitPrice,
          totalValue: item.amount,
          reason: `Nhập theo phiếu ${receipt.code}`,
          note: item.note || "",
          supplier: receipt.supplierName,
          receiptCode: receipt.code,
          batchNumber: item.batchNumber || "",
          expiryDate: item.expiryDate || null,
          createdBy: actor.id,
          createdByName: actor.name,
        },
      },
      { upsert: true },
    );
  } catch (err) {
    if (err.code !== 11000) throw err; // trùng = giao dịch đã được ghi, bỏ qua
  }
};

// =============================
// XÁC NHẬN PHIẾU: draft -> processing -> confirmed
// =============================
const confirmReceipt = async (id, actor) => {
  const receipt = await StockReceipt.findById(id);
  if (!receipt) throw new HttpError(404, "Không tìm thấy phiếu nhập");

  if (receipt.status === "confirmed") {
    throw new HttpError(409, "Phiếu đã được xác nhận nhập kho trước đó");
  }
  if (receipt.status === "cancelled") {
    throw new HttpError(409, "Phiếu đã bị hủy, không thể xác nhận");
  }

  const recovering = receipt.status === "processing";

  if (
    recovering &&
    receipt.processingStartedAt &&
    Date.now() - receipt.processingStartedAt.getTime() < STALE_MS
  ) {
    throw new HttpError(409, "Phiếu đang được xử lý, vui lòng đợi giây lát");
  }

  // Kiểm tra lại dữ liệu liên quan trước khi cộng kho (bỏ qua khi đang khôi phục
  // phiếu đã cộng dở, để hoàn tất chứ không bỏ lửng)
  if (!recovering) {
    const supplier = await Supplier.findById(receipt.supplier).select("name isActive").lean();
    if (!supplier || !supplier.isActive) {
      throw new HttpError(400, "Nhà cung cấp đã ngừng hợp tác, hãy sửa phiếu và chọn nhà cung cấp khác");
    }

    const ings = await Ingredient.find({
      _id: { $in: receipt.items.map((i) => i.ingredient) },
    })
      .select("name unit isActive")
      .lean();
    const map = new Map(ings.map((i) => [String(i._id), i]));

    for (const item of receipt.items) {
      const ing = map.get(String(item.ingredient));
      if (!ing) throw new HttpError(400, `Nguyên liệu "${item.ingredientName}" không còn tồn tại`);
      if (!ing.isActive) {
        throw new HttpError(400, `Nguyên liệu "${ing.name}" đã ngừng sử dụng, hãy sửa hoặc hủy phiếu`);
      }
      if (ing.unit !== item.unit) {
        throw new HttpError(
          400,
          `Đơn vị của "${ing.name}" đã đổi từ ${item.unit} sang ${ing.unit}, hãy sửa lại phiếu`,
        );
      }
    }
  }

  // Giành quyền xử lý (atomic): chỉ 1 request thắng, các request khác nhận 409
  const claimed = await StockReceipt.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { status: "draft" },
        { status: "processing", processingStartedAt: { $lt: new Date(Date.now() - STALE_MS) } },
      ],
    },
    { $set: { status: "processing", processingStartedAt: new Date() } },
    { returnDocument: "after" },
  );

  if (!claimed) {
    throw new HttpError(409, "Phiếu vừa được thay đổi hoặc đang được xử lý bởi người khác");
  }

  try {
    for (const item of claimed.items) {
      await applyItem(claimed, item, actor);
    }
  } catch (err) {
    // Giữ nguyên "processing": các dòng đã cộng đã có dấu vết, xác nhận lại sẽ không cộng trùng
    throw new HttpError(
      500,
      `Lỗi khi cộng tồn kho (${err.message}). Phiếu giữ trạng thái "Đang xử lý" - hãy bấm xác nhận lại sau ít phút, hệ thống sẽ không cộng trùng.`,
    );
  }

  const done = await StockReceipt.findOneAndUpdate(
    { _id: id, status: "processing" },
    {
      $set: {
        status: "confirmed",
        confirmedAt: new Date(),
        confirmedBy: actor.id,
        confirmedByName: actor.name,
        processingStartedAt: null,
      },
    },
    { returnDocument: "after" },
  );

  return done;
};

const assertCanModifyDraft = (req, receipt) => {
  if (receipt.status !== "draft") {
    throw new HttpError(
      409,
      receipt.status === "confirmed"
        ? "Phiếu đã nhập kho, không thể sửa/hủy. Nếu có sai sót hãy dùng Điều chỉnh tồn kho"
        : receipt.status === "processing"
          ? "Phiếu đang được xử lý, không thể sửa/hủy"
          : "Phiếu đã bị hủy",
    );
  }
  if (
    req.user.role === "staff" &&
    String(receipt.createdBy) !== String(req.user.id)
  ) {
    throw new HttpError(403, "Bạn chỉ được sửa/hủy phiếu nháp do chính mình tạo");
  }
};

// =============================
// GET / - danh sách phiếu
// query: search, status, supplier, from, to (ngày nhập), page, limit
// =============================
router.get("/", verifyToken, canUse, async (req, res) => {
  try {
    const { search, status, supplier, from, to } = req.query;

    const filter = {};

    if (RECEIPT_STATUSES.includes(status)) filter.status = status;

    if (supplier && OBJECT_ID_RX.test(supplier)) {
      filter.supplier = supplier;
    }

    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { code: rx },
        { supplierName: rx },
        { receivedBy: rx },
        { "items.batchNumber": rx },
        { "items.ingredientName": rx },
      ];
    }

    const range = {};
    if (from && parseDay(from)) range.$gte = parseDay(from);
    if (to && parseDay(to)) range.$lte = new Date(parseDay(to).getTime() + 86400000 - 1);
    if (Object.keys(range).length) filter.receiptDate = range;

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);

    const [rows, total] = await Promise.all([
      StockReceipt.find(filter)
        .select(
          "code supplier supplierName receiptDate receivedBy totalAmount status createdByName confirmedAt createdAt items.ingredientName",
        )
        .sort({ receiptDate: -1, createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      StockReceipt.countDocuments(filter),
    ]);

    // danh sách chỉ cần số dòng + vài tên nguyên liệu để xem trước
    const items = rows.map(({ items: lines = [], ...r }) => ({
      ...r,
      itemCount: lines.length,
      itemPreview: lines.slice(0, 2).map((l) => l.ingredientName),
    }));

    res.json({
      success: true,
      data: items,
      pagination: { page, limit, total, totalPages: Math.max(Math.ceil(total / limit), 1) },
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// GET /:id - chi tiết phiếu
// =============================
router.get("/:id", verifyToken, canUse, async (req, res) => {
  try {
    const receipt = await StockReceipt.findById(req.params.id).lean();
    if (!receipt) throw new HttpError(404, "Không tìm thấy phiếu nhập");
    res.json({ success: true, data: receipt });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// POST / - lập phiếu nhập (nháp), hoặc lập + xác nhận luôn (confirm: true)
// body: { supplier, receiptDate, receivedBy?, note?, items[], confirm?, clientRequestId? }
// =============================
router.post("/", verifyToken, canUse, async (req, res) => {
  try {
    const clientRequestId =
      typeof req.body.clientRequestId === "string" && req.body.clientRequestId.trim()
        ? req.body.clientRequestId.trim().slice(0, 100)
        : undefined;

    // Gửi lại cùng request (bấm đúp, retry mạng) -> trả phiếu đã tạo, KHÔNG tạo mới
    if (clientRequestId) {
      const existing = await StockReceipt.findOne({ clientRequestId }).lean();
      if (existing) {
        return res.json({
          success: true,
          message: "Phiếu đã được tạo trước đó",
          data: existing,
          duplicate: true,
        });
      }
    }

    const actor = await getActor(req);
    const header = await validateHeader(req.body, actor);
    const { items, totalAmount } = await buildItems(req.body.items, req.body.receiptDate);

    let receipt;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        receipt = await StockReceipt.create({
          ...header,
          code: await generateCode(),
          clientRequestId,
          items,
          totalAmount,
          status: "draft",
          createdBy: actor.id,
          createdByName: actor.name,
        });
        break;
      } catch (err) {
        if (err.code === 11000) {
          // Trùng clientRequestId (request song song): trả về phiếu đã được tạo
          if (clientRequestId) {
            const dup = await StockReceipt.findOne({ clientRequestId }).lean();
            if (dup) {
              return res.json({
                success: true,
                message: "Phiếu đã được tạo trước đó",
                data: dup,
                duplicate: true,
              });
            }
          }
          // Trùng mã phiếu (tạo đồng thời): sinh mã mới và thử lại
          if (attempt < 4) continue;
        }
        throw err;
      }
    }

    if (req.body.confirm === true) {
      try {
        const confirmed = await confirmReceipt(receipt._id, actor);
        return res.status(201).json({
          success: true,
          message: `Đã tạo và nhập kho phiếu ${confirmed.code}`,
          data: confirmed,
        });
      } catch (err) {
        err.message = `Đã lưu nháp phiếu ${receipt.code} nhưng chưa nhập kho được: ${err.message}`;
        err.data = receipt;
        throw err;
      }
    }

    res.status(201).json({
      success: true,
      message: `Đã lưu nháp phiếu ${receipt.code}`,
      data: receipt,
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// PUT /:id - sửa phiếu NHÁP
// =============================
router.put("/:id", verifyToken, canUse, async (req, res) => {
  try {
    const existing = await StockReceipt.findById(req.params.id).lean();
    if (!existing) throw new HttpError(404, "Không tìm thấy phiếu nhập");
    assertCanModifyDraft(req, existing);

    const actor = await getActor(req);
    const header = await validateHeader(req.body, actor);
    const { items, totalAmount } = await buildItems(req.body.items, req.body.receiptDate);

    // chỉ ghi khi phiếu VẪN là nháp (chặn sửa trong lúc đang xác nhận)
    const updated = await StockReceipt.findOneAndUpdate(
      { _id: req.params.id, status: "draft" },
      { $set: { ...header, items, totalAmount } },
      { returnDocument: "after", runValidators: true },
    );

    if (!updated) {
      throw new HttpError(409, "Phiếu vừa được thay đổi trạng thái, không thể sửa");
    }

    res.json({ success: true, message: `Đã cập nhật phiếu ${updated.code}`, data: updated });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// POST /:id/confirm - xác nhận nhập kho (cộng tồn)
// =============================
router.post("/:id/confirm", verifyToken, canUse, async (req, res) => {
  try {
    const actor = await getActor(req);
    const receipt = await confirmReceipt(req.params.id, actor);
    res.json({
      success: true,
      message: `Đã xác nhận nhập kho phiếu ${receipt.code}`,
      data: receipt,
    });
  } catch (error) {
    sendError(res, error);
  }
});

// =============================
// POST /:id/cancel - hủy phiếu NHÁP (không ảnh hưởng tồn kho)
// body: { reason? }
// =============================
router.post("/:id/cancel", verifyToken, canUse, async (req, res) => {
  try {
    const existing = await StockReceipt.findById(req.params.id).lean();
    if (!existing) throw new HttpError(404, "Không tìm thấy phiếu nhập");
    assertCanModifyDraft(req, existing);

    const actor = await getActor(req);

    const cancelled = await StockReceipt.findOneAndUpdate(
      { _id: req.params.id, status: "draft" },
      {
        $set: {
          status: "cancelled",
          cancelledAt: new Date(),
          cancelledByName: actor.name,
          cancelReason: String(req.body.reason ?? "").trim().slice(0, 300),
        },
      },
      { returnDocument: "after" },
    );

    if (!cancelled) {
      throw new HttpError(409, "Phiếu vừa được thay đổi trạng thái, không thể hủy");
    }

    res.json({ success: true, message: `Đã hủy phiếu ${cancelled.code}`, data: cancelled });
  } catch (error) {
    sendError(res, error);
  }
});

module.exports = router;
