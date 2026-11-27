import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import api from "../../services/api";

import "../../style/products.css";
import { toast } from "react-toastify";
import { getRole, canEditCatalog } from "../../untils/auth";
import useRealtimeRefresh from "../../hooks/useRealtimeRefresh";
import { confirmAction } from "../../services/notifications";

import {
  FaPlus,
  FaSearch,
  FaEdit,
  FaTrash,
  FaStar,
  FaTag,
  FaBoxOpen,
} from "react-icons/fa";

// =========================
// FIX HELPER: lấy giá hiển thị (hỗ trợ cả pizza lẫn sản phẩm thường)
// =========================

const getDisplayPrice = (item) => {

  if (item.sizes?.length > 0) {
    const min = Math.min(...item.sizes.map((s) => s.price));
    return min;
  }

  return item.price ?? 0;

};

// =========================
// FIX HELPER: lấy tổng stock (hỗ trợ cả pizza lẫn sản phẩm thường)
// =========================

const getTotalStock = (item) => {

  if (item.sizes?.length > 0) {
    return item.sizes.reduce((acc, s) => acc + (s.stock || 0), 0);
  }

  return item.stock ?? 0;

};

export default function Products() {

  const navigate = useNavigate();

  const canEdit = canEditCatalog(getRole());

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeTab, setActiveTab] = useState("");

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");

  // =========================
  // FETCH PRODUCTS
  // =========================

  const fetchProducts = async () => {

    try {

      const res = await api.get("/products?limit=1000");

      setProducts(res.data.data);

    } catch (error) {

      console.error(error);

    }

  };

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await api.get("/categories");
        const fetchedCategories = res.data.data || [];
        setCategories(fetchedCategories);
        setActiveTab((current) =>
          fetchedCategories.some((category) => category.slug === current)
            ? current
            : fetchedCategories[0]?.slug || ""
        );
      } catch (error) {
        console.error(error);
        toast.error(error.response?.data?.message || "Không thể tải danh mục");
      }
    };

    fetchCategories();
  }, []);

  useRealtimeRefresh(fetchProducts, "catalog:changed", true);

  // =========================
  // FILTER + SORT
  // =========================

  const filtered = products
    .filter(
      (item) =>
        item.category?.slug === activeTab &&
        item.name.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {

      // FIX: dùng getDisplayPrice thay vì a.price trực tiếp
      if (sort === "low") {
        return getDisplayPrice(a) - getDisplayPrice(b);
      }

      if (sort === "high") {
        return getDisplayPrice(b) - getDisplayPrice(a);
      }

      return 0;

    });

  // =========================
  // DELETE
  // =========================

 const handleDelete = async (e, id) => {

  e.stopPropagation();

  // ===== CONFIRM DELETE =====
  const confirmed = await confirmAction({
    title: "Xóa sản phẩm?",
    message: "Sản phẩm sẽ bị xóa vĩnh viễn!",
    confirmText: "Xóa sản phẩm",
  });

  // nếu bấm hủy
  if (!confirmed) return;

  try {

    const token =
      localStorage.getItem("token");

    await api.delete(

      `/products/${id}`,

      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }

    );

    setProducts(

      products.filter(
        (item) => item._id !== id
      )

    );

    toast.success(
      "Xóa sản phẩm thành công"
    );

  } catch (error) {

    console.error(error);

    toast.error(

      error.response?.data?.message ||

      "Không thể xóa"

    );

  }

};

  return (

    <div className="padv-container">

      {/* HEADER */}
      <div className="padv-header">

        <div className="padv-title">

          <h2>Quản lý sản phẩm</h2>

          <span className="padv-count">{filtered.length} sản phẩm</span>

        </div>

        <Link to="/addProducts" className="padv-add-btn" style={!canEdit ? { display: "none" } : undefined}>
          <FaPlus />
          <span>Thêm sản phẩm</span>
        </Link>

      </div>

      {/* FILTER */}
      <div className="padv-filter">

        <div className="padv-search-box">

          <FaSearch className="padv-search-icon" />

          <input
            type="text"
            placeholder="Tìm sản phẩm..."
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">Sắp xếp</option>
          <option value="low">Giá thấp → cao</option>
          <option value="high">Giá cao → thấp</option>
        </select>

      </div>

      {/* CATEGORY TABS */}
      <div className="padv-tabs">

        {categories.map((cat) => (

          <button
            key={cat.slug}
            className={activeTab === cat.slug ? "padv-active" : ""}
            onClick={() => setActiveTab(cat.slug)}
          >
            {cat.name}
          </button>

        ))}

      </div>

      {/* EMPTY */}
      {filtered.length === 0 ? (

        <div className="padv-empty">
          <FaBoxOpen className="padv-empty-icon" />
          <p>Không có sản phẩm nào</p>
        </div>

      ) : (

        <div className="padv-table-wrap">

          <table className="padv-table">

            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Giá</th>
                <th>Tồn kho</th>
                <th>Khuyến mãi</th>
                <th>Nổi bật</th>
                <th>Hành động</th>
              </tr>
            </thead>

            <tbody>

              {filtered.map((item) => {

                // FIX: tính stock và price qua helper, hỗ trợ pizza
                const totalStock = getTotalStock(item);
                const displayPrice = getDisplayPrice(item);

                return (

                  <tr
                    key={item._id}
                    className="padv-row"
                    onClick={() => navigate(`/editProduct/${item._id}`)}
                  >

                    {/* PRODUCT */}
                    <td>
                      <div className="padv-product-cell">

                        <img
                          src={item.image}
                          alt={item.name}
                          className="padv-thumb"
                        />

                        <div className="padv-product-info">

                          <span className="padv-product-name">
                            {item.name}
                          </span>

                          {item.description && (
                            <span className="padv-product-desc">
                              {item.description.slice(0, 60)}
                              {item.description.length > 60 ? "..." : ""}
                            </span>
                          )}

                        </div>

                      </div>
                    </td>

                    {/* PRICE — FIX: hiển thị đúng cho cả pizza */}
                    <td>
                      <span className="padv-price">
                        {item.sizes?.length > 0
                          ? `từ ${displayPrice.toLocaleString("vi-VN")}đ`
                          : displayPrice
                          ? `${displayPrice.toLocaleString("vi-VN")}đ`
                          : "Chưa có giá"
                        }
                      </span>
                    </td>

                    {/* STOCK — FIX: dùng getTotalStock thay vì item.stock */}
                    <td>
                      <span
                        className={`padv-stock-badge ${
                          totalStock === 0
                            ? "out"
                            : totalStock < 5
                            ? "low"
                            : "ok"
                        }`}
                      >
                        {totalStock === 0
                          ? "Hết hàng"
                          : `${totalStock} còn`
                        }
                      </span>
                    </td>

                    {/* PROMOTION */}
                    <td>
                      {item.promotion?.value ? (
                        <span className="padv-promo-badge">
                          <FaTag />
                          {item.promotion.type === "percent"
                            ? `-${item.promotion.value}%`
                            : `-${item.promotion.value.toLocaleString("vi-VN")}đ`
                          }
                        </span>
                      ) : (
                        <span className="padv-no-data">—</span>
                      )}
                    </td>

                    {/* FEATURED */}
                    <td>
                      {item.isFeatured ? (
                        <span className="padv-featured-badge">
                          <FaStar /> Nổi bật
                        </span>
                      ) : (
                        <span className="padv-no-data">—</span>
                      )}
                    </td>

                    {/* ACTION */}
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="padv-row-actions">

                        {canEdit ? (
                          <>
                            <button
                              className="padv-btn-edit"
                              onClick={() => navigate(`/editProduct/${item._id}`)}
                            >
                              <FaEdit />
                              <span>Sửa</span>
                            </button>

                            <button
                              className="padv-btn-delete"
                              onClick={(e) => handleDelete(e, item._id)}
                            >
                              <FaTrash />
                            </button>
                          </>
                        ) : (
                          <span style={{ color: "#aaa", fontSize: 13 }}>Chỉ xem</span>
                        )}

                      </div>
                    </td>

                  </tr>

                );

              })}

            </tbody>

          </table>

        </div>

      )}

    </div>

  );

}