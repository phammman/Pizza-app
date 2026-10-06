import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";

import api from "../services/api";
import "../style/promotion.css";

export default function AddPromotion() {
  const navigate = useNavigate();

  const [products, setProducts] = useState([]);
  const [discount, setDiscount] = useState("");
  const [expiryDateTime, setExpiryDateTime] = useState("");
  const [promotionType, setPromotionType] = useState("percent");
  const [selected, setSelected] = useState([]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const res = await api.get("/products?limit=1000");
        setProducts(res.data.data || []);
      } catch (error) {
        console.error(error);
        toast.error("Không thể tải danh sách sản phẩm");
      }
    };

    fetchProducts();
  }, []);

  const toggleProduct = (product) => {
    const exists = selected.find((p) => p._id === product._id);

    if (exists) {
      setSelected(selected.filter((p) => p._id !== product._id));
      return;
    }

    setSelected([...selected, product]);
  };

  const getProductPrice = (product) => {
    if (product.sizes?.length > 0) {
      return Math.min(...product.sizes.map((s) => s.price));
    }
    return product.price || 0;
  };

  const getDiscountedPrice = (basePrice) => {
    if (!discount || Number(discount) <= 0) return basePrice;

    if (promotionType === "percent") {
      return basePrice - (basePrice * Number(discount)) / 100;
    }

    return Math.max(0, basePrice - Number(discount));
  };

  const handleSave = async () => {
    if (!discount || Number(discount) <= 0) {
      toast.error("Vui lòng nhập mức giảm hợp lệ");
      return;
    }

    if (selected.length === 0) {
      toast.error("Vui lòng chọn ít nhất một sản phẩm");
      return;
    }

    try {
      const token = localStorage.getItem("token");

      // datetime-local uses the user's local timezone; store the instant as ISO.
      const promotionEndDate = expiryDateTime
        ? new Date(expiryDateTime).toISOString()
        : null;

      await Promise.all(
        selected.map((product) =>
          api.put(
            `/products/${product._id}`,
            {
              promotionType,
              promotionValue: Number(discount),
              promotionStartDate: new Date().toISOString(),
              promotionEndDate,
            },
            {
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          )
        )
      );

      toast.success("Áp dụng khuyến mãi thành công");
      navigate("/promotion");
    } catch (error) {
      console.error(error);
      toast.error("Không thể lưu khuyến mãi");
    }
  };

  return (
    <div className="promo-page promo-add-page">
      <div className="emp-add-header promo-add-header">
        <Link to="/promotion" className="emp-back">
          &larr;
        </Link>
        <div>
          <h2>Tạo khuyến mãi</h2>
          <p>Tạo chương trình giảm giá mới cho các sản phẩm</p>
        </div>
      </div>

      <div className="promo-form promo-add-form">
        <div className="promo-add-fields">
          <div className="promo-field">
            <label>Loại khuyến mãi</label>
            <select value={promotionType} onChange={(e) => setPromotionType(e.target.value)}>
              <option value="percent">Phần trăm (%)</option>
              <option value="fixed">Số tiền cố định (đ)</option>
            </select>
          </div>
          <div className="promo-field">
            <label>{promotionType === "percent" ? "Phần trăm giảm" : "Số tiền giảm"}</label>
            <input
              type="number"
              min={0}
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              placeholder={promotionType === "percent" ? "VD: 20" : "VD: 50000"}
            />
          </div>
          <div className="promo-field promo-field-full">
            <label>Thời gian hết hạn <span>(tùy chọn)</span></label>
            <input
              type="datetime-local"
              value={expiryDateTime}
              onChange={(e) => setExpiryDateTime(e.target.value)}
            />
          </div>
        </div>

        <section className="promo-product-section">
          <div className="promo-section-heading">
            <div>
              <span>Danh sách sản phẩm</span>
              <h3>Chọn sản phẩm áp dụng</h3>
            </div>
            <strong>{selected.length} đã chọn</strong>
          </div>

          <div className="product-grid">
          {products.map((p) => {
            const isChecked = selected.some((sp) => sp._id === p._id);
            const basePrice = getProductPrice(p);
            const discountedPrice = getDiscountedPrice(basePrice);

            return (
              <div
                key={p._id}
                className={`product-card ${isChecked ? "active" : ""}`}
                onClick={() => toggleProduct(p)}
              >
                <div className="checkbox-custom">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleProduct(p)}
                    onClick={(e) => e.stopPropagation()}
                  />
                  <span className="checkmark"></span>
                </div>

                <div className="product-info">
                  <span className="product-name">{p.name}</span>
                  {p.sizes?.length > 0 && (
                    <span className="product-size">(Pizza - {p.sizes.map((s) => s.size).join("/")})</span>
                  )}
                  <div className="product-prices">
                    {discount && Number(discount) > 0 ? (
                      <>
                        <span className="original-price">
                          {basePrice.toLocaleString("vi-VN")}đ
                        </span>
                        <span className="discounted-price">
                          {Math.round(discountedPrice).toLocaleString("vi-VN")}đ
                        </span>
                      </>
                    ) : (
                      <span>{basePrice.toLocaleString("vi-VN")}đ</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </section>

        <div className="selected-list promo-selected-list">
          <h4>Đã chọn ({selected.length}):</h4>
          {selected.length > 0 ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {selected.map((p) => (
                <span key={p._id} className="selected-tag">
                  {p.name}
                  <button
                    style={{
                      marginLeft: "4px",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      color: "inherit",
                    }}
                    onClick={() => toggleProduct(p)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          ) : (
            <span className="selected-tag muted">Chưa có sản phẩm nào</span>
          )}
        </div>

        <div className="promo-actions">
          <button className="cancel" onClick={() => navigate("/promotion")}>
            Hủy
          </button>
          <button className="save" onClick={handleSave}>
            Áp dụng cho {selected.length} sản phẩm
          </button>
        </div>
      </div>
    </div>
  );
}