import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";

import api from "../services/api";
import "../style/promotion.css";

function toDateTimeInputValue(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (number) => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function EditPromotion() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [promotionType, setPromotionType] = useState("percent");
  const [discount, setDiscount] = useState("");
  const [expiryDateTime, setExpiryDateTime] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await api.get(`/products/${id}`);
        const data = response.data.data;
        setProduct(data);
        setPromotionType(data.promotion?.type || "percent");
        setDiscount(data.promotion?.value?.toString() || "");
        setExpiryDateTime(toDateTimeInputValue(data.promotion?.endDate));
      } catch (error) {
        console.error(error);
        toast.error("Không thể tải khuyến mãi");
        navigate("/promotion");
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id, navigate]);

  const handleSave = async () => {
    const value = Number(discount);
    if (!discount || !Number.isFinite(value) || value <= 0) {
      toast.error("Vui lòng nhập mức giảm hợp lệ");
      return;
    }

    if (promotionType === "percent" && value > 100) {
      toast.error("Phần trăm giảm không được vượt quá 100%");
      return;
    }

    try {
      setSaving(true);
      await api.put(`/products/${id}`, {
        promotionType,
        promotionValue: value,
        promotionStartDate: product.promotion?.startDate || null,
        promotionEndDate: expiryDateTime ? new Date(expiryDateTime).toISOString() : null,
      });
      toast.success("Đã cập nhật khuyến mãi");
      navigate("/promotion");
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể cập nhật khuyến mãi");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="promo-page"><p>Đang tải khuyến mãi...</p></div>;
  if (!product) return null;

  return (
    <div className="promo-page promo-edit-page">
      <div className="emp-add-header promo-edit-header">
        <Link to="/promotion" className="emp-back">&larr;</Link>
        <div>
          <h2>Sửa khuyến mãi</h2>
          <p>Cập nhật mức giảm và thời gian áp dụng cho sản phẩm</p>
        </div>
      </div>
      <div className="promo-form promo-edit-form">
        <div className="promo-edit-product">
          <img src={product.image} alt={product.name} />
          <div>
            <span className="promo-edit-product-label">Sản phẩm đang áp dụng</span>
            <strong>{product.name}</strong>
            <span>Chỉnh sửa chương trình đang áp dụng cho sản phẩm này</span>
          </div>
        </div>
        <div className="promo-edit-fields">
          <div className="promo-field">
            <label>Loại khuyến mãi</label>
            <select value={promotionType} onChange={(event) => setPromotionType(event.target.value)}>
              <option value="percent">Phần trăm (%)</option>
              <option value="fixed">Số tiền cố định (đ)</option>
            </select>
          </div>
          <div className="promo-field">
            <label>{promotionType === "percent" ? "Phần trăm giảm" : "Số tiền giảm"}</label>
            <input type="number" min="0" value={discount} onChange={(event) => setDiscount(event.target.value)} />
          </div>
          <div className="promo-field promo-field-full">
            <label>Thời gian hết hạn <span>(tùy chọn)</span></label>
            <input type="datetime-local" value={expiryDateTime} onChange={(event) => setExpiryDateTime(event.target.value)} />
          </div>
        </div>
        <div className="promo-actions">
          <button className="cancel" onClick={() => navigate("/promotion")}>Hủy</button>
          <button className="save" onClick={handleSave} disabled={saving}>{saving ? "Đang lưu..." : "Lưu thay đổi"}</button>
        </div>
      </div>
    </div>
  );
}