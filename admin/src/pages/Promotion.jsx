import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";

import api from "../services/api";
import "../style/promotion.css";
import { isPromotionActive, applyPromotion } from "../untils/promotion";
import { FaEdit, FaEye, FaPlus, FaSearch, FaTag, FaTrash } from "react-icons/fa";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { confirmAction } from "../services/notifications";

export default function Promotions() {
  const [promoData, setPromoData] = useState([]);
  const [search, setSearch] = useState("");
  const [detailPromo, setDetailPromo] = useState(null);

  const fetchPromotions = async () => {
    try {
      const res = await api.get("/products?limit=1000");

      const products = (res.data.data || []).filter(
        (item) => item.promotion && Number(item.promotion.value) > 0
      );

      setPromoData(products);
    } catch (error) {
      console.error(error);
      toast.error("Không thể tải danh sách khuyến mãi");
    }
  };

  useRealtimeRefresh(fetchPromotions, ["catalog:changed"], true);

  const handleDeletePromo = async (productId) => {
    if (!(await confirmAction({
      title: "Xóa khuyến mãi?",
      message: "Bạn có chắc chắn muốn xóa khuyến mãi này?",
      confirmText: "Xóa khuyến mãi",
    }))) return;

    try {
      const token = localStorage.getItem("token");

      await api.put(
        `/products/${productId}`,
        {
          promotionType: "percent",
          promotionValue: "",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      toast.success("Đã xóa khuyến mãi");
      fetchPromotions();
    } catch (error) {
      console.error(error);
      toast.error("Không thể xóa khuyến mãi");
    }
  };

  const filteredPromos = promoData.filter((promo) => {
    const text = `${promo.name} ${promo.promotion?.type || ""}`.toLowerCase();
    return text.includes(search.toLowerCase());
  });

  const formatPromoValue = (promo) => {
    if (!promo) return "—";

    if (promo.type === "fixed") {
      return `Giảm ${Number(promo.value).toLocaleString("vi-VN")}đ`;
    }

    return `Giảm ${Number(promo.value)}%`;
  };

  const getBasePrice = (product) => {
    if (product.sizes?.length > 0) {
      return Math.min(...product.sizes.map((s) => s.price));
    }
    return product.price || 0;
  };

  const getDiscountedPrice = (basePrice, promotion) => {
    return applyPromotion(basePrice, promotion);
  };

  return (
    <div className="promo-list-page">
      <div className="promo-list-header">
        <div className="promo-list-heading">
          <span className="promo-heading-icon" aria-hidden="true">
            <FaTag />
          </span>
          <div>
            <span className="promo-list-eyebrow">MARKETING / ƯU ĐÃI</span>
            <h1>Quản lý khuyến mãi</h1>
            <p>Theo dõi mức giảm giá và thời hạn ưu đãi sản phẩm.</p>
          </div>
        </div>

        <div className="promo-list-header-actions">
          <span className="promo-count-pill">
            {filteredPromos.length} chương trình đang hiển thị
          </span>
          <Link to="/addPromotion" className="promo-add-btn">
            <FaPlus />
            <span>Tạo khuyến mãi</span>
          </Link>
        </div>
      </div>

      <section className="promo-list-panel" aria-label="Danh sách khuyến mãi">
        <div className="promo-list-toolbar">
          <div>
            <h2>Danh sách ưu đãi</h2>
            <p>Các sản phẩm đang có chương trình khuyến mãi.</p>
          </div>
          <div className="promo-toolbar-controls">
            <div className="promo-search-box">
              <FaSearch aria-hidden="true" />
              <input
                aria-label="Tìm sản phẩm khuyến mãi"
                placeholder="Tìm sản phẩm khuyến mãi..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <span className="promo-results-count">
              {filteredPromos.length} kết quả
            </span>
          </div>
        </div>

        <div className="promo-table-wrap">
          <table className="promo-table">
            <thead>
              <tr>
                <th scope="col">Sản phẩm</th>
                <th scope="col">Loại / mức giảm</th>
                <th scope="col">Giá ưu đãi</th>
                <th scope="col">Thời hạn</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {filteredPromos.length > 0 ? (
                filteredPromos.map((promo) => {
                  const endDate = promo.promotion?.endDate || null;
                  const isActive = isPromotionActive(promo.promotion);
                  const basePrice = getBasePrice(promo);
                  const discountedPrice = getDiscountedPrice(basePrice, promo.promotion);

                  return (
                    <tr key={promo._id} className="promo-table-row">
                      <td>
                        <div className="promo-product-cell">
                          <img src={promo.image} alt={promo.name} />
                          <div className="promo-product-info">
                            <strong>{promo.name}</strong>
                            {promo.sizes?.length > 0 && (
                              <span>
                                Pizza - {promo.sizes.map((s) => s.size).join(" / ")}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="promo-value-badge">
                          <FaTag aria-hidden="true" />
                          {formatPromoValue(promo.promotion)}
                        </span>
                      </td>
                      <td>
                        <div className="promo-price-cell">
                          {isActive ? (
                            <>
                              <span className="promo-original-price">
                                {basePrice.toLocaleString("vi-VN")}đ
                              </span>
                              <strong>
                                {Math.round(discountedPrice).toLocaleString("vi-VN")}đ
                              </strong>
                            </>
                          ) : (
                            <strong className="promo-expired-price">
                              {basePrice.toLocaleString("vi-VN")}đ
                            </strong>
                          )}
                        </div>
                      </td>
                      <td>
                        {endDate ? (
                          <div className="promo-expiry-cell">
                            <span>{new Date(endDate).toLocaleDateString("vi-VN")}</span>
                            <span>{new Date(endDate).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</span>
                          </div>
                        ) : (
                          <span className="promo-no-expiry">Không giới hạn</span>
                        )}
                      </td>
                      <td>
                        <span className={`promo-status ${isActive ? "is-active" : "is-expired"}`}>
                          <span className="promo-status-dot" aria-hidden="true" />
                          {isActive ? "Hoạt động" : "Hết hạn"}
                        </span>
                      </td>

                      <td>
                        <div className="promo-row-actions">
                          <button
                            className="promo-view-btn"
                            onClick={() => setDetailPromo(promo)}
                            title="Xem chi tiết khuyến mãi"
                            aria-label={`Xem chi tiết khuyến mãi ${promo.name}`}
                          >
                            <FaEye />
                          </button>
                          <Link
                            className="promo-edit-btn"
                            to={`/editPromotion/${promo._id}`}
                            title="Sửa khuyến mãi"
                            aria-label={`Sửa khuyến mãi ${promo.name}`}
                          >
                            <FaEdit />
                          </Link>
                          <button
                            className="promo-delete-btn"
                            onClick={() => handleDeletePromo(promo._id)}
                            title="Xóa khuyến mãi"
                            aria-label={`Xóa khuyến mãi ${promo.name}`}
                          >
                            <FaTrash />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="promo-empty">
                    <span className="promo-empty-icon" aria-hidden="true">
                      <FaTag />
                    </span>
                    <strong>
                      {search ? "Không tìm thấy khuyến mãi phù hợp" : "Chưa có khuyến mãi nào"}
                    </strong>
                    <span>
                      {search
                        ? "Hãy thử tìm bằng tên sản phẩm hoặc loại giảm giá khác."
                        : "Tạo khuyến mãi để bắt đầu áp dụng ưu đãi cho sản phẩm."}
                    </span>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detailPromo && (
        <div className="promo-modal-backdrop" onClick={() => setDetailPromo(null)}>
          <section className="promo-detail-modal" onClick={(event) => event.stopPropagation()}>
            <div className="promo-detail-scroll">
              <div className="promo-detail-header">
                <div>
                  <span className="promo-detail-kicker">Chi tiết khuyến mãi</span>
                  <h3>{detailPromo.name}</h3>
                </div>
                <button className="promo-modal-close" onClick={() => setDetailPromo(null)} aria-label="Đóng">
                  &times;
                </button>
              </div>
              <div className="promo-detail-hero">
                <div className="promo-detail-image-wrap">
                  <img src={detailPromo.image} alt={detailPromo.name} />
                  <span className={`promo-detail-status ${isPromotionActive(detailPromo.promotion) ? "is-active" : "is-expired"}`}>
                    {isPromotionActive(detailPromo.promotion) ? "Đang hoạt động" : "Đã hết hạn"}
                  </span>
                </div>
                <div className="promo-detail-summary">
                  <span>Mức giảm</span>
                  <strong>{formatPromoValue(detailPromo.promotion)}</strong>
                  <p>Giá được áp dụng tự động khi chương trình còn hiệu lực.</p>
                </div>
              </div>
              <div className="promo-detail-grid">
                <div className="promo-detail-item">
                  <span>Bắt đầu</span>
                  <strong>{detailPromo.promotion?.startDate ? new Date(detailPromo.promotion.startDate).toLocaleString("vi-VN") : "Không xác định"}</strong>
                </div>
                <div className="promo-detail-item">
                  <span>Kết thúc</span>
                  <strong>{detailPromo.promotion?.endDate ? new Date(detailPromo.promotion.endDate).toLocaleString("vi-VN") : "Không giới hạn"}</strong>
                </div>
              </div>
              {detailPromo.sizes?.length > 0 && (
                <div className="promo-detail-sizes">
                  <div className="promo-detail-section-title">
                    <span>Giá theo size</span>
                    <small>{detailPromo.sizes.length} kích thước</small>
                  </div>
                  <ul className="promo-size-list">
                    {detailPromo.sizes.map((size) => (
                      <li key={size.size}>
                        <span>Size {size.size}</span>
                        <strong>{Number(size.price).toLocaleString("vi-VN")}đ</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="promo-detail-actions">
                <button className="cancel" onClick={() => setDetailPromo(null)}>Đóng</button>
                <Link className="save" to={`/editPromotion/${detailPromo._id}`}>Sửa khuyến mãi</Link>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}