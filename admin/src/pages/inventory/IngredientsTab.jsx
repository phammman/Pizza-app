import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import {
  FaSearch, FaEye, FaEdit, FaLock, FaLockOpen, FaArrowDown, FaArrowUp, FaBoxOpen,
} from "react-icons/fa";
import api from "../../services/api";
import Pagination from "./Pagination";
import StatusBadge from "./StatusBadge";
import {
  CATEGORY_LABEL, errMsg, fmtMoney, fmtQty,
} from "./inventoryUtils";

const STATUS_CHIPS = [
  ["", "Tất cả"],
  ["in_stock", "Còn hàng"],
  ["low_stock", "Sắp hết"],
  ["out_of_stock", "Hết hàng"],
];

export default function IngredientsTab({
  refreshKey, initialStatus, canManage, canOperate,
  onView, onEdit, onStock, onChanged,
}) {
  const [filters, setFilters] = useState({
    search: "",
    category: "",
    status: initialStatus || "",
    active: "true",
    sort: "createdAt",
  });
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  // debounce ô tìm kiếm
  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((f) => (f.search === searchInput ? f : { ...f, search: searchInput }));
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchList = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ page, limit: 10 });
      Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
      if (filters.sort === "name") params.set("order", "asc");
      const res = await api.get(`/inventory/ingredients?${params}`);
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      toast.error(errMsg(e, "Không tải được danh sách nguyên liệu"));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    fetchList();
  }, [fetchList, refreshKey]);

  const setFilter = (k, v) => {
    setFilters((f) => ({ ...f, [k]: v }));
    setPage(1);
  };

  const toggleActive = async (ing) => {
    const locking = ing.isActive;
    const r = await Swal.fire({
      title: locking ? "Ngừng sử dụng nguyên liệu?" : "Mở khóa nguyên liệu?",
      text: locking
        ? "Nguyên liệu sẽ không thể nhập/xuất và không còn cảnh báo. Lịch sử kho vẫn được giữ."
        : "Nguyên liệu sẽ được sử dụng trở lại.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: locking ? "#e53935" : "#16a34a",
      cancelButtonColor: "#6b7280",
      confirmButtonText: locking ? "Khóa" : "Mở khóa",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });
    if (!r.isConfirmed) return;

    try {
      const res = await api.patch(`/inventory/ingredients/${ing._id}/status`, { isActive: !ing.isActive });
      toast.success(res.data.message);
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Không thể cập nhật trạng thái"));
    }
  };

  const hasFilter = filters.search || filters.category || filters.status || filters.active !== "true";

  return (
    <>
      <div className="inv-filter">
        <div className="inv-search">
          <FaSearch />
          <input
            placeholder="Tìm theo tên, mã hoặc nhà cung cấp..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select value={filters.category} onChange={(e) => setFilter("category", e.target.value)}>
          <option value="">Tất cả loại</option>
          {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={filters.active} onChange={(e) => setFilter("active", e.target.value)}>
          <option value="true">Đang sử dụng</option>
          <option value="false">Ngừng sử dụng</option>
          <option value="all">Tất cả trạng thái</option>
        </select>
        <select value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)}>
          <option value="createdAt">Mới thêm</option>
          <option value="name">Tên A → Z</option>
          <option value="quantity">Tồn kho</option>
          <option value="importPrice">Giá nhập</option>
        </select>
      </div>

      <div className="inv-chips">
        {STATUS_CHIPS.map(([val, label]) => (
          <button
            key={val || "all"}
            className={filters.status === val ? "active" : ""}
            onClick={() => {
              setFilters((f) => ({ ...f, status: val, active: val ? "true" : f.active }));
              setPage(1);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {!loading && items.length === 0 ? (
        <div className="inv-empty">
          <FaBoxOpen />
          <p>{hasFilter ? "Không có nguyên liệu phù hợp bộ lọc" : "Kho chưa có nguyên liệu nào"}</p>
          {hasFilter ? (
            <button className="inv-btn ghost" onClick={() => {
              setSearchInput("");
              setFilters({ search: "", category: "", status: "", active: "true", sort: "createdAt" });
              setPage(1);
            }}>Xóa bộ lọc</button>
          ) : canManage ? (
            <small>Bấm “Thêm nguyên liệu” để bắt đầu.</small>
          ) : null}
        </div>
      ) : (
        <div className={`inv-table-wrap ${loading ? "loading" : ""}`}>
          <table className="inv-table">
            <thead>
              <tr>
                <th>Nguyên liệu</th>
                <th>Loại</th>
                <th>ĐVT</th>
                <th className="num">Tồn kho</th>
                <th className="num">Tồn tối thiểu</th>
                <th className="num">Giá nhập</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((ing) => (
                <tr key={ing._id} className={`inv-row ${ing.isActive ? "" : "locked"}`} onClick={() => onView(ing._id)}>
                  <td>
                    <div className="inv-name">
                      <b>{ing.name}</b>
                      <small>{ing.code}{ing.supplier ? ` · ${ing.supplier}` : ""}</small>
                    </div>
                  </td>
                  <td>{CATEGORY_LABEL[ing.category]}</td>
                  <td>{ing.unit}</td>
                  <td className="num">
                    <span className={`inv-qty ${ing.isActive ? ing.status : ""}`}>{fmtQty(ing.quantity)}</span>
                  </td>
                  <td className="num">{fmtQty(ing.minStock)}</td>
                  <td className="num">{fmtMoney(ing.importPrice)}</td>
                  <td><StatusBadge ingredient={ing} /></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="inv-actions">
                      {canOperate && ing.isActive && (
                        <>
                          <button className="inv-act green" title="Nhập kho" onClick={() => onStock(ing, "import")}><FaArrowDown /></button>
                          <button className="inv-act red" title="Xuất kho" onClick={() => onStock(ing, "export")}><FaArrowUp /></button>
                        </>
                      )}
                      <button className="inv-act" title="Xem chi tiết" onClick={() => onView(ing._id)}><FaEye /></button>
                      {canManage && (
                        <>
                          <button className="inv-act" title="Sửa" onClick={() => onEdit(ing)}><FaEdit /></button>
                          <button
                            className={`inv-act ${ing.isActive ? "red" : "green"}`}
                            title={ing.isActive ? "Ngừng sử dụng" : "Mở khóa"}
                            onClick={() => toggleActive(ing)}
                          >
                            {ing.isActive ? <FaLock /> : <FaLockOpen />}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={pagination} onPage={setPage} />
    </>
  );
}
