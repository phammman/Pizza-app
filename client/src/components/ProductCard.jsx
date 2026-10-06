import { useNavigate } from "react-router-dom";
import { FiShoppingCart, FiTag } from "react-icons/fi";
import { applyPromotion } from "../untils/promotion";
import PromotionCountdown, { usePromotionCountdown } from "./PromotionCountdown";
import { Clock } from "lucide-react";

export default function ProductCard({
  product,
}) {

  const navigate =
    useNavigate();

  const goToDetail = () => {

    navigate(
      `/product/${product._id}`
    );

  };

  // =========================
  // PRICE
  // =========================

  const originalPrice =
    product.sizes?.length > 0

      ? Math.min(
          ...product.sizes.map(
            (s) => s.price
          )
        )

      : product.price;

  const { isActive: hasPromotion, remainingMs } = usePromotionCountdown(product.promotion);

  const displayPrice = hasPromotion
    ? applyPromotion(originalPrice, product.promotion)
    : originalPrice;

  const savingAmount = Math.max(0, originalPrice - displayPrice);

  const isOutOfStock = product.sizes?.length > 0
    ? product.sizes.every((size) => size.stock < 1)
    : product.stock < 1;

  return (

    <div
    className={`product-card ${hasPromotion ? "has-promotion" : ""} ${isOutOfStock ? "out-of-stock" : ""}`}
    onClick={() => !isOutOfStock && goToDetail()}
    >

      {hasPromotion && (
        <span className="promotion-badge">
          <strong>Ưu đãi đặc biệt</strong>
          {product.promotion.type === "percent"
            ? `-${product.promotion.value}%`
            : `-${Number(product.promotion.value).toLocaleString("vi-VN")}đ`}
        </span>
      )}

      {hasPromotion && <PromotionCountdown remainingMs={remainingMs} />}

      <img
        src={product.image}
        alt={product.name}
      />

      <h3>
        {product.name}
      </h3>

      {isOutOfStock && <span className="out-of-stock-label">Hết hàng</span>}

      <p className="desc">
        {product.description}
      </p>

      {hasPromotion ? (
        <div className="bottom promotion-bottom">
          <div className="promotion-price-panel">
            <span className="original-price">
              {originalPrice?.toLocaleString("vi-VN")}đ
            </span>
            <div className="promotion-price-line">
              <strong className="current-price">
                {displayPrice?.toLocaleString("vi-VN")}đ
              </strong>
              <span className="saving-badge">
                Tiết kiệm<br />
                {savingAmount.toLocaleString("vi-VN")}đ
              </span>
            </div>
          </div>

          <div className="promotion-action-row">
            <div className="promotion-start-price">
              <FiTag aria-hidden="true" />
              <span>
                Giá chỉ từ
                <strong>{displayPrice?.toLocaleString("vi-VN")}đ</strong>
              </span>
            </div>
            <button
              className="buy-now-button"
              disabled={isOutOfStock}
              onClick={(e) => {
                e.stopPropagation();
                if (!isOutOfStock) goToDetail();
              }}
            >
              <FiShoppingCart aria-hidden="true" />
              {isOutOfStock ? "Hết hàng" : "Mua ngay →"}
            </button>
          </div>
        </div>
      ) : (
        <div className="bottom regular-bottom">
           <div className="promotion-price-panel">
            <span className="original-price-not-promotion">
              {/* {originalPrice?.toLocaleString("vi-VN")}đ */}
              {/* <br></br> */}
              Giá bán
            </span>
            <div className="promotion-price-line1">
              <strong className="current-price">
                {displayPrice?.toLocaleString("vi-VN")}đ
              </strong>
            </div>
          </div>
          <div className="regular-action-row">
            <div className="regular-price">
              <FiTag aria-hidden="true" />
              <span>
                Giá chỉ từ
                <strong>{displayPrice?.toLocaleString("vi-VN")}đ</strong>
              </span>
            </div>
            <button
              className="buy-now-button"
              disabled={isOutOfStock}
              onClick={(e) => {
                e.stopPropagation();
                if (!isOutOfStock) goToDetail();
              }}
            >
              <FiShoppingCart aria-hidden="true" />
              {isOutOfStock ? "Hết hàng" : "Mua ngay →"}
            </button>
          </div>
        </div>
      )}

    </div>
  );
}