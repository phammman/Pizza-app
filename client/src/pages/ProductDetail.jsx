import { useEffect, useState } from "react";
import {
  useParams,
  useNavigate,
} from "react-router-dom";

import api from "../services/api";
import "../style/productDetail.css";
import ProductCard from "../components/ProductCard";
import PromotionCountdown, { usePromotionCountdown } from "../components/PromotionCountdown";
import { applyPromotion } from "../untils/promotion";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function ProductDetail() {

  const { id } =
    useParams();

  const navigate =
    useNavigate();

  const [product, setProduct] =
    useState(null);

  const [related, setRelated] =
    useState([]);

  const [quantity, setQuantity] =
    useState(1);

  const [size, setSize] =
    useState(null);

  const [activeTab, setActiveTab] =
    useState("desc");

  const [toast, setToast] =
    useState(null);

  const [imgLoaded, setImgLoaded] =
    useState(false);

  const [loading, setLoading] =
    useState(true);
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    "catalog:changed",
  );

  // =========================
  // CATEGORY NAME
  // =========================

  const categoryName = product

    ? String(
        product.category?.name ||
          product.category ||
          ""
      )

    : "";

  // =========================
  // IS PIZZA
  // =========================

  const isPizza =
    product?.sizes?.length > 0;

  // =========================
  // SELECTED SIZE
  // =========================

  const selectedSizeData =
    product?.sizes?.find(
      (s) => s.size === size
    );

  // =========================
  // CALCULATE DISCOUNT PRICE
  // =========================

  const calculateDiscountedPrice = (basePrice) => {
    return applyPromotion(basePrice, product?.promotion);
  };

  // =========================
  // DISPLAY PRICE
  // =========================

  const originalPrice = isPizza

    ? selectedSizeData?.price ||
      product?.sizes?.[0]?.price ||
      0

    : product?.price || 0;

  const displayPrice = calculateDiscountedPrice(originalPrice);

  const { isActive: hasPromotion, remainingMs } = usePromotionCountdown(product?.promotion);

  // =========================
  // DISPLAY STOCK
  // =========================

  const displayStock = isPizza

    ? selectedSizeData?.stock || 0

    : product?.stock || 0;

  // =========================
  // FETCH PRODUCT
  // =========================

  useEffect(() => {

    const fetchProduct =
      async () => {

        try {

          setLoading(true);

          setImgLoaded(false);

          // PRODUCT
          const res =
            await api.get(
              `/products/${id}`
            );

          const productData =
            res.data.data;

          setProduct(productData);

          // AUTO SELECT SIZE
          if (
            productData.sizes?.length > 0
          ) {

            setSize(
              productData.sizes[0].size
            );

          }

          // =========================
          // RELATED PRODUCTS
          // =========================

          const categoryValue =
            productData.category?._id ||
            productData.category?.name ||
            productData.category;

          const relatedRes =
            await api.get(
              `/products?category=${categoryValue}`
            );

          const relatedProducts =
            (
              relatedRes.data.data ||
              []
            ).filter(
              (item) =>
                item._id !==
                productData._id &&
                String(
                  item.category?._id ||
                    item.category?.name ||
                    item.category
                ) === String(categoryValue)
            );

          setRelated(
            relatedProducts
          );

        } catch (error) {

          console.error(error);

        } finally {

          setLoading(false);

        }

      };

    fetchProduct();

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });

  }, [id, realtimeVersion]);

  // =========================
  // TOAST
  // =========================

  const showToast = (
    msg,
    type = "success"
  ) => {

    setToast({
      msg,
      type,
    });

    setTimeout(() => {

      setToast(null);

    }, 2500);

  };

  // =========================
  // ADD TO CART
  // =========================

  const handleCart = async () => {

    try {

      const token =
        localStorage.getItem("token");

      if (!token) {

        showToast(
          "Bạn cần đăng nhập trước",
          "error"
        );

        return false;

      }

      if (isPizza && !size) {

        showToast(
          "Vui lòng chọn kích thước",
          "error"
        );

        return false;

      }
      
      // CHECK STOCK
      if (
        quantity > displayStock
      ) {

        showToast(
          `Chỉ còn ${displayStock} sản phẩm`,
          "error"
        );

        return false;

      }

      if (displayStock <= 0) {

        showToast(
          "Sản phẩm đã hết hàng",
          "error"
        );

        return false;

      }

      await api.post(

        "/cart",

        {
          productId: product._id,
          quantity,
          size,
        },

        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }

      );

      window.dispatchEvent(
        new Event("cart-changed")
      );

      showToast(
        "Đã thêm vào giỏ hàng"
      );

      return true;

    } catch (error) {

      console.error(error);

      showToast(
        error.response?.data?.message ||
          "Lỗi thêm giỏ hàng",
        "error"
      );

      return false;

    }
  };

  // =========================
  // BUY NOW
  // =========================

  const handleBuyNow =
    async () => {

      const success =
        await handleCart();

      if (success) {

        navigate("/shoppingcart");

      }

    };

  // =========================
  // LOADING
  // =========================

  if (loading) {

    return (

      <div className="pd-loading">

        <div className="pd-spinner" />

        <span>
          Đang tải sản phẩm...
        </span>

      </div>

    );

  }

  // =========================
  // NOT FOUND
  // =========================

  if (!product) {

    return (

      <div
        style={{
          padding: "80px 20px",
          textAlign: "center",
        }}
      >

        <h2>
          Không tìm thấy sản phẩm
        </h2>

      </div>

    );

  }

  return (

    <>

      <div className="pd-wrap">

        {/* TOAST */}
        {toast && (

          <div
            className={`pd-toast ${toast.type}`}
          >
            {toast.msg}
          </div>

        )}

        {/* BREADCRUMB */}
        <nav className="pd-breadcrumb">

          <a
            onClick={() =>
              navigate("/")
            }
          >
            Trang chủ
          </a>

          <span>›</span>

          <a href={`/${categoryName}`}>
            {categoryName}
          </a>

          <span>›</span>

          <span>
            {product.name}
          </span>

        </nav>

        {/* MAIN */}
        <div className="pd-main">

          {/* IMAGE */}
          <div className="pd-img-wrap">

            <img
              src={product.image}
              alt={product.name}
              className={
                imgLoaded
                  ? "loaded"
                  : ""
              }
              onLoad={() =>
                setImgLoaded(true)
              }
            />

          </div>

          {/* INFO */}
          <div className="pd-info">

            <h1 className="pd-name">
              {product.name}
            </h1>

            {/* META */}
            <div className="pd-meta">

              <div className="pd-meta-item">

                <span className="pd-stars">
                  ★★★★★
                </span>

                <span>5.0</span>

              </div>

              <div className="pd-meta-item">

                <span>
                  Đã bán
                </span>

                <strong
                  style={{
                    color: "#1a1a1a",
                  }}
                >
                  {(product.soldCount || 0).toLocaleString("vi-VN")}
                </strong>

              </div>

              <div className="pd-meta-item">

                Danh mục:&nbsp;

                <strong
                  style={{
                    color: "#ee4d2d",
                  }}
                >
                  {categoryName}
                </strong>

              </div>

            </div>

            {/* PRICE */}
            <div className="pd-price-box">

              <div className="pd-price-label">
                Giá bán
              </div>

              <div className="pd-price">

                {hasPromotion && (

                  <span
                    className="pd-original-price"
                    style={{
                      textDecoration: "line-through",
                      color: "#999",
                      marginRight: "10px",
                      fontSize: "14px",
                    }}
                  >
                    {originalPrice.toLocaleString("vi-VN")}đ
                  </span>

                )}

                <span
                  style={{
                    color: hasPromotion
                      ? "#ee4d2d"
                      : "inherit",
                    fontSize: hasPromotion
                      ? "24px"
                      : "inherit",
                    fontWeight: hasPromotion
                      ? "600"
                      : "inherit",
                  }}
                >
                  {displayPrice.toLocaleString("vi-VN")}đ
                </span>

              </div>

              {hasPromotion && (

                <div
                  style={{
                    marginTop: "8px",
                    fontSize: "13px",
                    color: "#16a34a",
                  }}
                >

                  <span>
                    Giảm{" "}
                    {product.promotion.type ===
                    "percent"

                      ? `${product.promotion.value}%`

                      : `${product.promotion.value.toLocaleString("vi-VN")}đ`}
                  </span>

                </div>

              )}

              {hasPromotion && (
                <PromotionCountdown
                  remainingMs={remainingMs}
                  className="pd-promotion-countdown"
                />
              )}

            </div>

            {/* STOCK */}
            <div className="pd-stock-section">

              <div className="pd-section-label">
                Tồn kho
              </div>

              <p
                style={{
                  color:
                    displayStock > 0
                      ? "#16a34a"
                      : "#dc2626",
                  fontWeight: "600",
                }}
              >

                {displayStock > 0

                  ? `Còn ${displayStock} sản phẩm`

                  : "Hết hàng"}

              </p>

            </div>

            {/* SIZE */}
            {isPizza && (

              <div className="pd-size-section">

                <div className="pd-section-label">
                  Kích thước
                </div>

                <div className="pd-sizes">

                  {product.sizes.map(
                    (s) => (

                      <button
                        key={s.size}
                        className={`pd-size-btn ${
                          size === s.size
                            ? "active"
                            : ""
                        }`}
                        onClick={() =>
                          setSize(s.size)
                        }
                      >

                        {s.size}

                      </button>

                    )
                  )}

                </div>

              </div>

            )}

            {/* QUANTITY */}
            <div className="pd-quantity-section">

              <div className="pd-section-label">
                Số lượng
              </div>

              <div className="pd-qty">

                <button
                  className="pd-qty-btn"
                  onClick={() =>
                    setQuantity(
                      (q) =>
                        Math.max(
                          1,
                          q - 1
                        )
                    )
                  }
                >
                  −
                </button>

                <input
                  className="pd-qty-input"
                  type="number"
                  min={1}
                  max={displayStock}
                  value={quantity}
                  onChange={(e) =>
                    setQuantity(

                      Math.min(
                        displayStock,

                        Math.max(
                          1,

                          parseInt(
                            e.target.value
                          ) || 1
                        )
                      )

                    )
                  }
                />

                <button
                  className="pd-qty-btn"
                  onClick={() =>
                    setQuantity(
                      (q) =>

                        Math.min(
                          displayStock,
                          q + 1
                        )
                    )
                  }
                >
                  +
                </button>

              </div>

            </div>

            {/* BUTTON */}
            {/* BUTTON */}
            <div className="pd-actions">

              <button
                className="pd-btn pd-btn-cart"
                onClick={() => {
                  if (displayStock <= 0) {
                    showToast("Sản phẩm đã hết hàng", "error");
                    return;
                  }
                  handleCart();
                }}
              >
                Thêm giỏ hàng
              </button>

              <button
                className="pd-btn pd-btn-buy"
                onClick={() => {
                  if (displayStock <= 0) {
                    showToast("Sản phẩm đã hết hàng", "error");
                    return;
                  }
                  handleBuyNow();
                }}
              >
                Mua ngay
              </button>

            </div>

          </div>

        </div>

        {/* TABS */}
        <div className="pd-tabs">

          <div className="pd-tab-nav">

            <button
              className={`pd-tab-btn ${
                activeTab === "desc"
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                setActiveTab("desc")
              }
            >
              Mô tả sản phẩm
            </button>

            <button
              className={`pd-tab-btn ${
                activeTab === "spec"
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                setActiveTab("spec")
              }
            >
              Thông tin chi tiết
            </button>

          </div>

          <div className="pd-tab-content">

            {activeTab === "desc" && (

              <p>
                {product.description ||
                  "Chưa có mô tả cho sản phẩm này."}
              </p>

            )}

            {activeTab === "spec" && (

              <div className="pd-specs">

                <div className="pd-spec-row">

                  <span className="pd-spec-key">
                    Danh mục
                  </span>

                  <span className="pd-spec-val">
                    {categoryName}
                  </span>

                </div>

                <div className="pd-spec-row">

                  <span className="pd-spec-key">
                    Giá
                  </span>

                  <span className="pd-spec-val">

                    {hasPromotion && (

                      <span
                        style={{
                          textDecoration: "line-through",
                          color: "#999",
                          marginRight: "8px",
                        }}
                      >
                        {originalPrice.toLocaleString("vi-VN")}đ
                      </span>

                    )}

                    <span
                      style={{
                        color: hasPromotion
                          ? "#ee4d2d"
                          : "inherit",
                        fontWeight: hasPromotion
                          ? "600"
                          : "inherit",
                      }}
                    >
                      {displayPrice.toLocaleString("vi-VN")}đ
                    </span>

                  </span>

                </div>

                <div className="pd-spec-row">

                  <span className="pd-spec-key">
                    Tồn kho
                  </span>

                  <span className="pd-spec-val">
                    {displayStock}
                  </span>

                </div>

                <div className="pd-spec-row">

                  <span className="pd-spec-key">
                    Tình trạng
                  </span>

                  <span className="pd-spec-val">

                    {displayStock > 0
                      ? "Còn hàng"
                      : "Hết hàng"}

                  </span>

                </div>

                {isPizza && (

                  <div className="pd-spec-row">

                    <span className="pd-spec-key">
                      Kích thước
                    </span>

                    <span className="pd-spec-val">

                      {product.sizes
                        .map((s) => s.size)
                        .join(" / ")}

                    </span>

                  </div>

                )}

              </div>

            )}

          </div>

        </div>

        {/* RELATED PRODUCTS */}
        {related.length > 0 && (

          <div className="pd-related">

            <h2 className="pd-section-title">
              Sản phẩm cùng loại
            </h2>

            <div className="pd-related-grid">

              {related.slice(0, 6).map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}

            </div>

          </div>

        )}

      </div>

    </>

  );

}