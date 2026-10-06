const mongoose = require("mongoose");

const RECEIPT_STATUSES = ["draft", "processing", "confirmed", "cancelled"];

// Một dòng nguyên liệu trên phiếu nhập
const receiptItemSchema = new mongoose.Schema({
  ingredient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Ingredient",
    required: true,
  },

  // Snapshot tại thời điểm lập phiếu
  ingredientName: { type: String, required: true },
  ingredientCode: { type: String, default: "" },
  unit: { type: String, required: true },

  quantity: { type: Number, required: true, min: 0.001 },
  unitPrice: { type: Number, required: true, min: 0 },

  // Thành tiền = quantity * unitPrice - luôn do SERVER tính, không tin client
  amount: { type: Number, required: true, min: 0 },

  batchNumber: { type: String, default: "", trim: true },
  expiryDate: { type: Date, default: null },
  note: { type: String, default: "", trim: true },
});

const stockReceiptSchema = new mongoose.Schema(
  {
    // PN000001, PN000002...
    code: { type: String, unique: true, index: true },

    // Chống tạo trùng phiếu khi bấm đúp / gửi lại request (client sinh 1 lần cho mỗi form)
    clientRequestId: { type: String, unique: true, sparse: true },

    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supplier",
      required: true,
      index: true,
    },
    supplierName: { type: String, required: true },
    supplierPhone: { type: String, default: "" },

    receiptDate: { type: Date, required: true, index: true },

    // Người nhập hàng (người nhận hàng thực tế)
    receivedBy: { type: String, required: true, trim: true },

    items: {
      type: [receiptItemSchema],
      validate: [(v) => v.length > 0, "Phiếu nhập phải có ít nhất 1 nguyên liệu"],
    },

    totalAmount: { type: Number, default: 0, min: 0 },

    note: { type: String, default: "", trim: true },

    // draft      : nháp, chưa ảnh hưởng tồn kho, được sửa/hủy
    // processing : đang cộng tồn (trạng thái trung gian, chống xác nhận đồng thời)
    // confirmed  : đã nhập kho - KHÔNG sửa/hủy nữa
    // cancelled  : đã hủy (chỉ hủy được khi còn nháp)
    status: {
      type: String,
      enum: RECEIPT_STATUSES,
      default: "draft",
      index: true,
    },

    processingStartedAt: { type: Date, default: null },

    confirmedAt: { type: Date, default: null },
    confirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    confirmedByName: { type: String, default: "" },

    cancelledAt: { type: Date, default: null },
    cancelledByName: { type: String, default: "" },
    cancelReason: { type: String, default: "", trim: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

stockReceiptSchema.index({ createdAt: -1 });

const StockReceipt = mongoose.model("StockReceipt", stockReceiptSchema);

module.exports = StockReceipt;
module.exports.RECEIPT_STATUSES = RECEIPT_STATUSES;
