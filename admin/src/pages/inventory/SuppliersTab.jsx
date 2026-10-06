import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { FaSearch, FaPlus, FaEdit, FaLock, FaLockOpen, FaTruck, FaFileInvoice } from "react-icons/fa";
import api from "../../services/api";
import Pagination from "./Pagination";
import SupplierFormModal from "./SupplierFormModal";
import { errMsg, fmtDate, fmtMoney } from "./inventoryUtils";

export default function SuppliersTab({ refreshKey, canManage, canOperate, onChanged }) {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({ search: "", active: "true", sort: "createdAt" });
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [formModal, setFormModal] = useState(null); // { supplier|null }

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
      const res = await api.get(`/suppliers?${params}`);
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      toast.error(errMsg(e, "Không tải được danh sách nhà cung cấp"));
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

  const toggleActive = async (s) => {
    const locking = s.isActive;
    const r = await Swal.fire({
      title: locking ? "Ngừng hợp tác nhà cung cấp?" : "Mở lại nhà cung cấp?",
      text: locking
        ? "Sẽ không thể chọn nhà cung cấp này cho phiếu nhập mới. Các phiếu cũ vẫn được giữ."
        : "Nhà cung cấp có thể được chọn lại khi lập phiếu nhập.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: locking ? "#e53935" : "#16a34a",
      cancelButtonColor: "#6b7280",
      confirmButtonText: locking ? "Ngừng hợp tác" : "Mở lại",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });
    if (!r.isConfirmed) return;

    try {
      const res = await api.patch(`/suppliers/${s._id}/status`, { isActive: !s.isActive });
      toast.success(res.data.message);
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Không thể cập nhật trạng thái"));
    }
  };

  const hasFilter = filters.search || filters.active !== "true";

  return (
    <>
      <div className="inv-filter">
        <div className="inv-search">
          <FaSearch />
          <input
            placeholder="Tìm theo tên, mã, người liên hệ hoặc số điện thoại..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select value={filters.active} onChange={(e) => setFilter("active", e.target.value)}>
          <option value="true">Đang hợp tác</option>
          <option value="false">Ngừng hợp tác</option>
          <option value="all">Tất cả</option>
        </select>
        <select value={filters.sort} onChange={(e) => setFilter("sort", e.target.value)}>
          <option value="createdAt">Mới thêm</option>
          <option value="name">Tên A → Z</option>
        </select>
        {canManage && (
          <button className="inv-btn primary" onClick={() => setFormModal({ supplier: null })}>
            <FaPlus /> Thêm nhà cung cấp
          </button>
        )}
      </div>

      {!loading && items.length === 0 ? (
        <div className="inv-empty">
          <FaTruck />
          <p>{hasFilter ? "Không có nhà cung cấp phù hợp bộ lọc" : "Chưa có nhà cung cấp nào"}</p>
          {!hasFilter && canManage && <small>Bấm “Thêm nhà cung cấp” để bắt đầu.</small>}
        </div>
      ) : (
        <div className={`inv-table-wrap ${loading ? "loading" : ""}`}>
          <table className="inv-table">
            <thead>
              <tr>
                <th>Nhà cung cấp</th>
                <th>Liên hệ</th>
                <th>Địa chỉ</th>
                <th className="num">Phiếu đã nhập</th>
                <th className="num">Tổng giá trị nhập</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s._id} className={`inv-row static ${s.isActive ? "" : "locked"}`}>
                  <td>
                    <div className="inv-name">
                      <b>{s.name}</b>
                      <small>{s.code}{s.taxCode ? ` · MST ${s.taxCode}` : ""}</small>
                    </div>
                  </td>
                  <td>
                    <div className="inv-name">
                      <span>{s.contactName || "—"}</span>
                      <small>{[s.phone, s.email].filter(Boolean).join(" · ")}</small>
                    </div>
                  </td>
                  <td>{s.address || "—"}</td>
                  <td className="num">
                    {s.receiptCount}
                    {s.lastReceiptDate && <small className="inv-sub">gần nhất {fmtDate(s.lastReceiptDate)}</small>}
                  </td>
                  <td className="num">{fmtMoney(s.totalPurchased)}</td>
                  <td>
                    <span className={`inv-badge ${s.isActive ? "in_stock" : "locked"}`}>
                      {s.isActive ? "Đang hợp tác" : "Ngừng hợp tác"}
                    </span>
                  </td>
                  <td>
                    <div className="inv-actions">
                      {canOperate && s.isActive && (
                        <button
                          className="inv-act green"
                          title="Tạo phiếu nhập từ nhà cung cấp này"
                          onClick={() => navigate(`/inventory/receipts/new?supplier=${s._id}`)}
                        >
                          <FaFileInvoice />
                        </button>
                      )}
                      {canManage && (
                        <>
                          <button className="inv-act" title="Sửa" onClick={() => setFormModal({ supplier: s })}><FaEdit /></button>
                          <button
                            className={`inv-act ${s.isActive ? "red" : "green"}`}
                            title={s.isActive ? "Ngừng hợp tác" : "Mở lại"}
                            onClick={() => toggleActive(s)}
                          >
                            {s.isActive ? <FaLock /> : <FaLockOpen />}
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

      {formModal && (
        <SupplierFormModal
          supplier={formModal.supplier}
          onClose={() => setFormModal(null)}
          onSaved={() => {
            setFormModal(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}
