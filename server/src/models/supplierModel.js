const mongoose = require("mongoose");

const supplierSchema = new mongoose.Schema(
  {
    // Mã tự sinh: NCC0001, NCC0002...
    code: { type: String, unique: true, index: true },

    name: {
      type: String,
      required: [true, "Vui lòng nhập tên nhà cung cấp"],
      trim: true,
    },

    contactName: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    email: { type: String, default: "", trim: true, lowercase: true },
    address: { type: String, default: "", trim: true },
    taxCode: { type: String, default: "", trim: true },
    note: { type: String, default: "", trim: true },

    // false = ngừng hợp tác (không xóa để giữ lịch sử phiếu nhập)
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Supplier", supplierSchema);
