import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FaSearch, FaHistory } from "react-icons/fa";
import api from "../../services/api";
import Pagination from "./Pagination";
import { TYPE_LABEL, errMsg, fmtDate, fmtDateTime, fmtMoney, fmtQty } from "./inventoryUtils";

const TYPE_CHIPS = [["", "Tất cả"], ["import", "Nhập kho"], ["export", "Xuất kho"], ["adjust", "Điều chỉnh"]];

export default function HistoryTab({ refreshKey }) {
  const [filters, setFilters] = useState({ search: "", type: "", from: "", to: "" });
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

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
      const params = new URLSearchParams({ page, limit: 15 });
      Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
      const res = await api.get(`/inventory/transactions?${params}`);
      setItems(res.data.data);
      setPagination(res.data.pagination);
    } catch (e) {
      toast.error(errMsg(e, "Không tải được lịch sử kho"));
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

  const invalidRange = filters.from && filters.to && filters.from > filters.to;

  return (
    <>
      <div className="inv-filter">
        <div className="inv-search">
          <FaSearch />
          <input
            placeholder="Tìm theo nguyên liệu, lý do, người thực hiện..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>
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
        {TYPE_CHIPS.map(([val, label]) => (
          <button key={val || "all"} className={filters.type === val ? "active" : ""} onClick={() => setFilter("type", val)}>
            {label}
          </button>
        ))}
      </div>

      {!loading && items.length === 0 ? (
        <div className="inv-empty">
          <FaHistory />
          <p>Không có giao dịch nào</p>
        </div>
      ) : (
        <div className={`inv-table-wrap ${loading ? "loading" : ""}`}>
          <table className="inv-table">
            <thead>
              <tr>
                <th>Thời gian</th>
                <th>Nguyên liệu</th>
                <th>Loại</th>
                <th className="num">Thay đổi</th>
                <th className="num">Tồn trước → sau</th>
                <th className="num">Giá trị</th>
                <th>Lý do / ghi chú</th>
                <th>Người thực hiện</th>
              </tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t._id} className="inv-row static">
                  <td className="nowrap">{fmtDateTime(t.createdAt)}</td>
                  <td>
                    <div className="inv-name">
                      <b>{t.ingredientName}</b>
                      <small>{t.ingredientCode}</small>
                    </div>
                  </td>
                  <td><span className={`inv-badge ${t.type}`}>{TYPE_LABEL[t.type]}</span></td>
                  <td className={`num ${t.change > 0 ? "inv-plus" : "inv-minus"}`}>
                    {t.change > 0 ? "+" : ""}{fmtQty(t.change)} {t.unit}
                  </td>
                  <td className="num nowrap">{fmtQty(t.quantityBefore)} → {fmtQty(t.quantityAfter)}</td>
                  <td className="num">{t.totalValue ? fmtMoney(t.totalValue) : "—"}</td>
                  <td>
                    <div className="inv-name">
                      <span>{t.reason || "—"}</span>
                      {(t.note || t.supplier || t.batchNumber || t.expiryDate) && (
                        <small>
                          {[
                            t.supplier,
                            t.batchNumber && `Lô ${t.batchNumber}`,
                            t.expiryDate && `HSD ${fmtDate(t.expiryDate)}`,
                            t.note,
                          ].filter(Boolean).join(" · ")}
                        </small>
                      )}
                    </div>
                  </td>
                  <td>{t.createdByName || "—"}</td>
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
