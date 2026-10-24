const mongoose = require("mongoose");

const CONSUMPTION_STATUSES = [
  "processing", //   đang trừ kho (trạng thái trung gian, chống xử lý đồng thời)
  "deducted", //     đã trừ kho
  "insufficient", // không đủ nguyên liệu - KHÔNG có nguyên liệu nào bị trừ
  "reverting", //    đang hoàn kho
  "reverted", //     đã hoàn kho (đơn bị hủy)
];

// Nguồn gốc của lượng tiêu hao: món nào, size nào, số lượng bao nhiêu
const sourceSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId },
    productName: { type: String, default: "" },
    size: { type: String, default: null },
    orderQuantity: { type: Number, default: 0 },
    perUnit: { type: Number, default: 0 }, // lượng cho 1 sản phẩm (theo đơn vị kho)
    quantity: { type: Number, default: 0 }, // = perUnit * orderQuantity
  },
  { _id: false },
);

const lineSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ingredient",
      required: true,
    },
    ingredientName: { type: String, default: "" },
    ingredientCode: { type: String, default: "" },
    unit: { type: String, default: "" },

    // Tổng lượng cần trừ cho cả đơn (theo đơn vị kho)
    quantity: { type: Number, required: true },

    sources: { type: [sourceSchema], default: [] },

    // Điền sau khi trừ kho thành công
    quantityBefore: { type: Number, default: null },
    quantityAfter: { type: Number, default: null },
    unitPrice: { type: Number, default: 0 },
    value: { type: Number, default: 0 },
  },
  { _id: false },
);

const missingRecipeSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId },
    productName: { type: String, default: "" },
    size: { type: String, default: null },
    quantity: { type: Number, default: 0 },
  },
  { _id: false },
);

const shortageSchema = new mongoose.Schema(
  {
    ingredient: { type: mongoose.Schema.Types.ObjectId },
    ingredientName: { type: String, default: "" },
    unit: { type: String, default: "" },
    needed: { type: Number, default: 0 },
    available: { type: Number, default: 0 },
    products: { type: [String], default: [] },
  },
  { _id: false },
);

// 1 đơn hàng <-> tối đa 1 bản ghi tiêu hao (unique theo order) -> không thể trừ kho 2 lần
const orderConsumptionSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      unique: true,
    },

    // Mã hiển thị: 7 ký tự cuối của _id (giống trang Đơn hàng)
    orderCode: { type: String, default: "", index: true },
    orderType: { type: String, enum: ["pos", "online"], default: "online" },
    customerName: { type: String, default: "" },

    status: {
      type: String,
      enum: CONSUMPTION_STATUSES,
      default: "processing",
      index: true,
    },
    processingStartedAt: { type: Date, default: null },

    lines: { type: [lineSchema], default: [] },
    missingRecipes: { type: [missingRecipeSchema], default: [] },
    shortages: { type: [shortageSchema], default: [] },

    totalValue: { type: Number, default: 0 },

    deductedAt: { type: Date, default: null },
    deductedByName: { type: String, default: "" },

    revertedAt: { type: Date, default: null },
    revertedByName: { type: String, default: "" },
    revertReason: { type: String, default: "" },
  },
  { timestamps: true },
);

orderConsumptionSchema.index({ createdAt: -1 });

const OrderConsumption = mongoose.model("OrderConsumption", orderConsumptionSchema);

module.exports = OrderConsumption;
module.exports.CONSUMPTION_STATUSES = CONSUMPTION_STATUSES;
