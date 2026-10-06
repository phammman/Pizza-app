// =============================
// PROMOTION HELPERS (client)
// Logic phải khớp với server/src/models/productModel.js
// để giá hiển thị luôn đúng với giá thực tế khi thanh toán.
// =============================

/**
 * Khuyến mãi có đang hiệu lực tại thời điểm hiện tại không
 * (đúng loại, giá trị > 0, và nằm trong khoảng startDate -> endDate)
 */
export function isPromotionActive(promotion, now = new Date()) {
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
 * Nếu khuyến mãi hết hạn / chưa bắt đầu -> trả về đúng giá gốc.
 */
export function applyPromotion(basePrice, promotion, now = new Date()) {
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

  return Math.round(Math.max(0, finalPrice));
}

/**
 * Lấy giá thấp nhất của sản phẩm (dùng cho danh sách/card sản phẩm),
 * xét cả pizza nhiều size.
 */
export function getBasePrice(product) {
  if (product?.sizes?.length > 0) {
    return Math.min(...product.sizes.map((s) => s.price));
  }
  return product?.price || 0;
}

/**
 * Trả về { originalPrice, finalPrice, hasPromotion } cho 1 sản phẩm,
 * đã xét đúng thời hạn khuyến mãi. Dùng basePrice tuỳ chọn (ví dụ giá
 * của 1 size cụ thể); nếu không truyền thì lấy giá thấp nhất.
 */
export function getProductPriceInfo(product, basePrice) {
  const original = basePrice !== undefined ? basePrice : getBasePrice(product);

  const active = isPromotionActive(product?.promotion);

  const finalPrice = active
    ? applyPromotion(original, product.promotion)
    : original;

  return {
    originalPrice: original,
    finalPrice,
    hasPromotion: active,
  };
}
