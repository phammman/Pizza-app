import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FaSearch, FaClipboardCheck } from "react-icons/fa";
import api from "../../services/api";
import Pagination from "./Pagination";
import ConsumptionStatusBadge from "./ConsumptionStatusBadge";
import ConsumptionDetailModal from "./ConsumptionDetailModal";
import { ORDER_TYPE_LABEL, errMsg, fmtDateTime, fmtMoney } from "./inventoryUtils";

const STATUS_CHIPS = [
  ["", "Tất cả"],
  ["deducted", "Đã trừ kho"],
  ["insufficient", "Thiếu nguyên liệu"],
  ["reverted", "Đã hoàn kho"],
];

export default function ConsumptionsTab({ refreshKey, initialStatus, canOperate, onChanged }) {
  const [filters, setFilters] = useState({ search: "", status: initialStatus || "", type: "", from: "", to: "" });
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState(null);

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
      const res = await api.get(`/consumptions?${params}`);
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      toast.error(errMsg(e, "Không tải được lịch sử tiêu hao"));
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
  const invalidRange = filters.from && filters.to && filters.from > filters.to;
  const hasFilter = Object.values(filters).some(Boolean);

  return (
    <>
      <div className="inv-filter">
        <div className="inv-search">
          <FaSearch />
          <input
            placeholder="Tìm theo mã đơn, khách hàng hoặc nguyên liệu..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
        <select value={filters.type} onChange={(e) => setFilter("type", e.target.value)}>
          <option value="">POS & Online</option>
          <option value="pos">Đơn POS</option>
          <option value="online">Đơn Online</option>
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
          <FaClipboardCheck />
          <p>{hasFilter ? "Không có bản ghi phù hợp bộ lọc" : "Chưa có đơn hàng nào bị trừ nguyên liệu"}</p>
          {!hasFilter && <small>Nguyên liệu được trừ tự động khi đơn hàng được xác nhận (hoặc POS thu tiền mặt), dựa trên định mức.</small>}
        </div>
      ) : (
        <div className={`inv-table-wrap ${loading ? "loading" : ""}`}>
          <table className="inv-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Đơn hàng</th>
                <th>Loại</th>
                <th className="num">Nguyên liệu</th>
                <th className="num">Giá trị</th>
                <th>Trạng thái</th>
                <th>Lưu ý</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c._id} className="inv-row" onClick={() => setDetailId(c.order)}>
                  <td className="nowrap">{fmtDateTime(c.deductedAt || c.createdAt)}</td>
                  <td>
                    <div className="inv-name">
                      <b>#{c.orderCode}</b>
                      <small>{c.customerName}</small>
                    </div>
                  </td>
                  <td><span className={`inv-badge ot-${c.orderType}`}>{ORDER_TYPE_LABEL[c.orderType]}</span></td>
                  <td className="num">{c.lineCount}</td>
                  <td className="num"><b>{c.status === "insufficient" ? "—" : fmtMoney(c.totalValue)}</b></td>
                  <td><ConsumptionStatusBadge status={c.status} /></td>
                  <td>
                    {c.shortageCount > 0 && <span className="inv-tag bad">Thiếu {c.shortageCount} nguyên liệu</span>}
                    {c.missingCount > 0 && <span className="inv-tag warn">{c.missingCount} món chưa có định mức</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination pagination={pagination} onPage={setPage} />

      {detailId && (
        <ConsumptionDetailModal
          orderId={detailId}
          canOperate={canOperate}
          onClose={closeDetail}
          onChanged={onChanged}
        />
      )}
    </>
  );
}
