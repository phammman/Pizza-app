const mongoose = require("mongoose");

// =============================
// DANH MỤC DÙNG CHUNG (server + dùng lại ở route)
// =============================

const INGREDIENT_CATEGORIES = [
  "dough", //     Bột & bánh
  "cheese", //    Phô mai & sữa
  "meat", //      Thịt & hải sản
  "vegetable", // Rau củ & trái cây
  "sauce", //     Sốt & gia vị
  "drink", //     Đồ uống
  "packaging", // Bao bì & dụng cụ
  "other", //     Khác
];

const INGREDIENT_UNITS = [
  "kg",
  "g",
  "lít",
  "ml",
  "cái",
  "gói",
  "hộp",
  "chai",
  "lon",
  "thùng",
  "túi",
];

const ingredientSchema = new mongoose.Schema(
  {
    // Mã nguyên liệu tự sinh: NL0001, NL0002...
    code: {
      type: String,
      unique: true,
      index: true,
    },

    name: {
      type: String,
      required: [true, "Vui lòng nhập tên nguyên liệu"],
      trim: true,
    },

    category: {
      type: String,
      enum: INGREDIENT_CATEGORIES,
      default: "other",
    },

    unit: {
      type: String,
      enum: INGREDIENT_UNITS,
      required: [true, "Vui lòng chọn đơn vị tính"],
    },

    // Số lượng tồn hiện tại.
    // KHÔNG sửa trực tiếp: chỉ thay đổi qua giao dịch kho (nhập/xuất/điều chỉnh)
    // để mọi biến động đều có lịch sử.
    quantity: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Mức tồn tối thiểu - quantity <= minStock thì cảnh báo "sắp hết"
    minStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Giá nhập gần nhất / đơn vị (VNĐ)
    importPrice: {
      type: Number,
      default: 0,
      min: 0,
    },

    supplier: {
      type: String,
      default: "",
      trim: true,
    },

    note: {
      type: String,
      default: "",
      trim: true,
    },

    // false = đã khóa / ngừng sử dụng (không xóa để giữ lịch sử kho)
    isActive: {
      type: Boolean,
      default: true,
    },

    // Dấu vết các dòng phiếu nhập đã cộng vào tồn ("<receiptId>:<itemId>").
    // Được ghi CÙNG LÚC với $inc quantity trong 1 lệnh atomic, nên nếu xác nhận
    // phiếu bị gọi lại (bấm đúp, retry sau lỗi) thì dòng đó không bao giờ cộng 2 lần.
    // Chỉ giữ 300 dấu vết gần nhất. Không trả ra API.
    appliedReceipts: {
      type: [String],
      default: [],
      select: false,
    },

    // Dấu vết các đơn hàng đã trừ nguyên liệu này ("<orderId>").
    // Ghi cùng lúc với $inc quantity (atomic) -> 1 đơn không bao giờ trừ 2 lần cùng nguyên liệu.
    // Tách riêng khỏi appliedReceipts vì số đơn lớn hơn nhiều; giữ 2000 dấu vết gần nhất.
    appliedOrders: {
      type: [String],
      default: [],
      select: false,
    },
  },
  { timestamps: true },
);

ingredientSchema.index({ category: 1, isActive: 1 });

// =============================
// HELPERS
// =============================

/**
 * Trạng thái tồn kho:
 *  - out_of_stock: hết hàng (quantity <= 0)
 *  - low_stock:    sắp hết (0 < quantity <= minStock)
 *  - in_stock:     còn hàng
 */
function computeStatus(quantity, minStock) {
  const q = Number(quantity) || 0;
  const min = Number(minStock) || 0;

  if (q <= 0) return "out_of_stock";
  if (q <= min) return "low_stock";
  return "in_stock";
}

ingredientSchema.statics.computeStatus = computeStatus;

// Làm tròn 3 chữ số thập phân để tránh sai số số thực (0.1 + 0.2)
function round3(n) {
  return Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
}

ingredientSchema.statics.round3 = round3;

const Ingredient = mongoose.model("Ingredient", ingredientSchema);

module.exports = Ingredient;
module.exports.INGREDIENT_CATEGORIES = INGREDIENT_CATEGORIES;
module.exports.INGREDIENT_UNITS = INGREDIENT_UNITS;
