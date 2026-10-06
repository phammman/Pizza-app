// =============================
// PROMOTION HELPERS (admin)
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
