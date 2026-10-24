const mongoose = require("mongoose");

const TRANSACTION_TYPES = ["import", "export", "adjust"];

const stockTransactionSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ingredient",
      required: true,
      index: true,
    },

    // Snapshot để lịch sử không bị đổi khi nguyên liệu bị sửa tên/đơn vị
    ingredientName: { type: String, required: true },
    ingredientCode: { type: String, default: "" },
    unit: { type: String, default: "" },

    type: {
      type: String,
      enum: TRANSACTION_TYPES,
      required: true,
      index: true,
    },

    // Lượng thay đổi CÓ DẤU: nhập > 0, xuất < 0, điều chỉnh +/-
    change: {
      type: Number,
      required: true,
    },

    quantityBefore: { type: Number, required: true },
    quantityAfter: { type: Number, required: true },

    // Đơn giá áp dụng cho giao dịch (nhập: giá nhập; xuất/điều chỉnh: giá nhập hiện hành)
    unitPrice: { type: Number, default: 0, min: 0 },

    // Giá trị = |change| * unitPrice
    totalValue: { type: Number, default: 0, min: 0 },

    reason: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },
    supplier: { type: String, default: "", trim: true },

    // Liên kết với phiếu nhập (chỉ có khi giao dịch sinh ra từ phiếu nhập kho)
    receipt: { type: mongoose.Schema.Types.ObjectId, ref: "StockReceipt" },
    receiptCode: { type: String, default: "" },
    receiptItem: { type: mongoose.Schema.Types.ObjectId },
    batchNumber: { type: String, default: "" },
    expiryDate: { type: Date, default: null },

    // Liên kết với đơn hàng (giao dịch sinh ra khi đơn trừ / hoàn nguyên liệu)
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    orderCode: { type: String, default: "" },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

stockTransactionSchema.index({ createdAt: -1 });

// Mỗi dòng phiếu nhập chỉ được có ĐÚNG 1 giao dịch kho (chống ghi lịch sử trùng).
// Partial index: các giao dịch nhập/xuất thủ công (không có receiptItem) không bị ảnh hưởng.
stockTransactionSchema.index(
  { receipt: 1, receiptItem: 1 },
  { unique: true, partialFilterExpression: { receiptItem: { $exists: true } } },
);

// Mỗi đơn hàng chỉ có 1 giao dịch xuất (export) và 1 giao dịch hoàn (adjust) cho mỗi nguyên liệu.
stockTransactionSchema.index(
  { order: 1, ingredient: 1, type: 1 },
  { unique: true, partialFilterExpression: { order: { $exists: true } } },
);

const StockTransaction = mongoose.model(
  "StockTransaction",
  stockTransactionSchema,
);

module.exports = StockTransaction;
module.exports.TRANSACTION_TYPES = TRANSACTION_TYPES;
