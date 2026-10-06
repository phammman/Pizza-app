import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FaSearch, FaEye, FaEdit, FaCheckCircle, FaBan, FaFileInvoice, FaPlus,
} from "react-icons/fa";
import api from "../../services/api";
import Pagination from "./Pagination";
import ReceiptStatusBadge from "./ReceiptStatusBadge";
import ReceiptDetailModal from "./ReceiptDetailModal";
import { cancelReceiptFlow, confirmReceiptFlow } from "./receiptActions";
import { errMsg, fmtDate, fmtMoney } from "./inventoryUtils";

const STATUS_CHIPS = [
  ["", "Tất cả"],
  ["draft", "Nháp"],
  ["confirmed", "Đã nhập kho"],
  ["cancelled", "Đã hủy"],
];

export default function ReceiptsTab({ refreshKey, canOperate, onChanged }) {
  const navigate = useNavigate();

  const [filters, setFilters] = useState({ search: "", status: "", supplier: "", from: "", to: "" });
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    api
      .get("/suppliers?active=all&limit=200&sort=name")
      .then((res) => setSuppliers(res.data.data))
      .catch(() => {});
  }, []);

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
      const res = await api.get(`/stock-receipts?${params}`);
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      toast.error(errMsg(e, "Không tải được danh sách phiếu nhập"));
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

  const closeDetail = useCallback(() => setDetailId(null), []);

  const run = async (flow, receipt) => {
    if (await flow(receipt)) onChanged();
  };

  const invalidRange = filters.from && filters.to && filters.from > filters.to;
  const hasFilter = Object.values(filters).some(Boolean);

  return (
    <>
      <div className="inv-filter">
        <div className="inv-search">
          <FaSearch />
          <input
            placeholder="Tìm theo mã phiếu, nhà cung cấp, nguyên liệu, số lô..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select value={filters.supplier} onChange={(e) => setFilter("supplier", e.target.value)}>
          <option value="">Tất cả nhà cung cấp</option>
          {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <label className="inv-date">
          Từ
          <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => setFilter("from", e.target.value)} />
        </label>
        <label className="inv-date">
          Đến
          <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => setFilter("to", e.target.value)} />
        </label>
      </div>
      {invalidRange && <p className="inv-error-line">Ngày bắt đầu phải trước ngày kết thúc.</p>}

      <div className="inv-chips">
        {STATUS_CHIPS.map(([val, label]) => (
          <button key={val || "all"} className={filters.status === val ? "active" : ""} onClick={() => setFilter("status", val)}>
            {label}
          </button>
        ))}
      </div>

      {!loading && items.length === 0 ? (
        <div className="inv-empty">
          <FaFileInvoice />
          <p>{hasFilter ? "Không có phiếu nhập phù hợp bộ lọc" : "Chưa có phiếu nhập kho nào"}</p>
          {!hasFilter && canOperate && (
            <button className="inv-btn primary" onClick={() => navigate("/inventory/receipts/new")}>
              <FaPlus /> Tạo phiếu nhập đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className={`inv-table-wrap ${loading ? "loading" : ""}`}>
          <table className="inv-table">
            <thead>
              <tr>
                <th>Mã phiếu</th>
                <th>Ngày nhập</th>
                <th>Nhà cung cấp</th>
                <th>Nguyên liệu</th>
                <th className="num">Tổng tiền</th>
                <th>Người nhập</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r._id} className="inv-row" onClick={() => setDetailId(r._id)}>
                  <td><b>{r.code}</b></td>
                  <td className="nowrap">{fmtDate(r.receiptDate)}</td>
                  <td>{r.supplierName}</td>
                  <td>
                    <div className="inv-name">
                      <span>{r.itemPreview?.join(", ")}{r.itemCount > 2 ? ` +${r.itemCount - 2}` : ""}</span>
                      <small>{r.itemCount} dòng</small>
                    </div>
                  </td>
                  <td className="num"><b>{fmtMoney(r.totalAmount)}</b></td>
                  <td>{r.receivedBy}</td>
                  <td><ReceiptStatusBadge status={r.status} /></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="inv-actions">
                      {canOperate && r.status === "draft" && (
                        <button className="inv-act green" title="Xác nhận nhập kho" onClick={() => run((x) => confirmReceiptFlow(x, r.itemCount), r)}>
                          <FaCheckCircle />
                        </button>
                      )}
                      <button className="inv-act" title="Xem chi tiết" onClick={() => setDetailId(r._id)}><FaEye /></button>
                      {canOperate && r.status === "draft" && (
                        <>
                          <button className="inv-act" title="Sửa phiếu" onClick={() => navigate(`/inventory/receipts/${r._id}/edit`)}><FaEdit /></button>
                          <button className="inv-act red" title="Hủy phiếu" onClick={() => run(cancelReceiptFlow, r)}><FaBan /></button>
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

      {detailId && (
        <ReceiptDetailModal
          id={detailId}
          canOperate={canOperate}
          onClose={closeDetail}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
