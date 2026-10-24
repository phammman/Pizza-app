const mongoose = require("mongoose");

const { INGREDIENT_UNITS } = require("./ingredientModel");

// Một dòng nguyên liệu trong định mức
const recipeItemSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Ingredient",
      required: true,
    },

    // Lượng cần cho 1 sản phẩm, tính theo `unit` của dòng này
    // (có thể khác đơn vị kho, vd định mức 200 g trong khi kho tính theo kg)
    quantity: {
      type: Number,
      required: true,
      min: [0.0001, "Số lượng định mức phải lớn hơn 0"],
    },

    unit: {
      type: String,
      enum: INGREDIENT_UNITS,
      required: true,
    },
  },
  { _id: false },
);

// Định mức nguyên liệu cho 1 sản phẩm theo 1 size.
//  - Pizza (có sizes): mỗi size S/M/L một định mức riêng
//  - Sản phẩm không có size (nước uống...): size = null
const recipeSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
      index: true,
    },

    size: {
      type: String,
      default: null,
    },

    items: {
      type: [recipeItemSchema],
      validate: [(v) => v.length > 0, "Định mức phải có ít nhất 1 nguyên liệu"],
    },

    note: { type: String, default: "", trim: true },

    // false = tạm ngưng áp dụng (không trừ kho theo định mức này)
    isActive: { type: Boolean, default: true },

    updatedByName: { type: String, default: "" },
  },
  { timestamps: true },
);

// Mỗi (sản phẩm, size) chỉ có 1 định mức
recipeSchema.index({ product: 1, size: 1 }, { unique: true });

module.exports = mongoose.model("Recipe", recipeSchema);
