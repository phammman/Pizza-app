const mongoose = require("mongoose");

const sizeSchema = new mongoose.Schema(
  {
    size: {
      type: String,
      required: true,
      enum: ["S", "M", "L"],
    },

    price: {
      type: Number,
      required: true,
      default: 0,
    },

    stock: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    _id: false,
  },
);

const promotionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["percent", "fixed"],
      default: null,
    },

    value: {
      type: Number,
      default: 0,
    },

    startDate: {
      type: Date,
      default: null,
    },

    endDate: {
      type: Date,
      default: null,
    },
  },
  {
    _id: false,
  },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    image: {
      type: String,
      default: "",
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
    },

    // =============================
    // PIZZA → DÙNG SIZES
    // =============================

    sizes: {
      type: [sizeSchema],
      default: [],
    },

    // =============================
    // SẢN PHẨM THƯỜNG
    // =============================

    price: {
      type: Number,
      default: 0,
      min: 0,
    },

    stock: {
      type: Number,
      default: 0,
      min: 0,
    },

    // =============================
    // PROMOTION
    // =============================

    promotion: {
      type: promotionSchema,
      default: null,
    },

    // =============================
    // FEATURED
    // =============================

    isFeatured: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

// =============================
// AUTO CHECK PRODUCT TYPE
// =============================

productSchema.pre(
  "save",

  function () {
    // pizza
    if (this.sizes && this.sizes.length > 0) {
      this.price = 0;

      this.stock = 0;
    }
  },
);

// =============================
// PROMOTION HELPERS
// (dùng chung cho cart / order / hiển thị giá
//  để đảm bảo giảm giá đúng % và đúng thời hạn)
// =============================

/**
 * Kiểm tra khuyến mãi có đang còn hiệu lực tại thời điểm hiện tại không
 * (đúng loại, đúng giá trị > 0, và nằm trong khoảng startDate -> endDate)
 */
function isPromotionActive(promotion, now = new Date()) {
  if (!promotion) return false;

  const value = Number(promotion.value);

  if (!promotion.type || !value || value <= 0) return false;

  if (promotion.startDate && now < new Date(promotion.startDate)) {
    return false;
  }

  if (promotion.endDate && now >= new Date(promotion.endDate)) {
    return false;
  }

  return true;
}

/**
 * Tính giá sau khuyến mãi từ 1 mức giá gốc.
 * Nếu khuyến mãi không còn hiệu lực -> trả về đúng giá gốc.
 */
function applyPromotion(basePrice, promotion, now = new Date()) {
  const base = Number(basePrice) || 0;

  if (!isPromotionActive(promotion, now)) {
    return base;
  }

  const value = Number(promotion.value);

  let finalPrice;

  if (promotion.type === "percent") {
    finalPrice = base - (base * value) / 100;
  } else {
    finalPrice = base - value;
  }

  // giá không được âm, và làm tròn về số nguyên (VNĐ)
  return Math.round(Math.max(0, finalPrice));
}

productSchema.statics.isPromotionActive = isPromotionActive;
productSchema.statics.applyPromotion = applyPromotion;

/**
 * Trả về thông tin giá đầy đủ (giá gốc + giá sau khuyến mãi) cho 1 sản phẩm,
 * có xét tới size (pizza) nếu có.
 */
productSchema.methods.getPriceInfo = function (size) {
  let originalPrice;

  let matchedSize = null;

  if (this.sizes && this.sizes.length > 0) {
    matchedSize = size
      ? this.sizes.find((s) => s.size === size)
      : this.sizes[0];

    originalPrice = matchedSize ? matchedSize.price : 0;
  } else {
    originalPrice = this.price || 0;
  }

  const active = isPromotionActive(this.promotion);

  const finalPrice = active
    ? applyPromotion(originalPrice, this.promotion)
    : originalPrice;

  return {
    originalPrice,
    finalPrice,
    hasPromotion: active,
    size: matchedSize ? matchedSize.size : null,
    stock: matchedSize ? matchedSize.stock : this.stock,
  };
};

module.exports = mongoose.model("Product", productSchema);
