import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend,
} from "recharts";
import {
  FaBoxes, FaExclamationTriangle, FaBan, FaCoins, FaArrowDown,
} from "react-icons/fa";
import {
  CATEGORY_COLOR, CATEGORY_LABEL, TYPE_LABEL, fmtDateTime, fmtMoney, fmtQty,
} from "./inventoryUtils";

export default function OverviewTab({ stats, canOperate, onStock, onGoList, onGoHistory }) {
  if (!stats) return <p className="inv-muted">Đang tải...</p>;

  const maxCat = Math.max(1, ...stats.byCategory.map((c) => c.value));

  return (
    <>
      <div className="inv-kpis">
        <div className="inv-kpi">
          <span className="inv-kpi-icon blue"><FaBoxes /></span>
          <div>
            <p>Tổng nguyên liệu</p>
            <h3>{stats.totalIngredients}</h3>
            <small>{stats.activeIngredients} đang dùng · {stats.inactiveIngredients} ngừng dùng</small>
          </div>
        </div>
        <button className="inv-kpi clickable" onClick={() => onGoList("low_stock")}>
          <span className="inv-kpi-icon amber"><FaExclamationTriangle /></span>
          <div>
            <p>Sắp hết hàng</p>
            <h3>{stats.lowStock}</h3>
            <small>Tồn ≤ mức tối thiểu</small>
          </div>
        </button>
        <button className="inv-kpi clickable" onClick={() => onGoList("out_of_stock")}>
          <span className="inv-kpi-icon red"><FaBan /></span>
          <div>
            <p>Hết hàng</p>
            <h3>{stats.outOfStock}</h3>
            <small>Cần nhập ngay</small>
          </div>
        </button>
        <div className="inv-kpi">
          <span className="inv-kpi-icon green"><FaCoins /></span>
          <div>
            <p>Giá trị tồn kho</p>
            <h3>{fmtMoney(stats.totalValue)}</h3>
            <small>Theo giá nhập gần nhất</small>
          </div>
        </div>
      </div>

      <div className="inv-grid-2">
        <section className="inv-card">
          <div className="inv-card-head">
            <h4>Giá trị nhập / xuất 7 ngày gần đây</h4>
          </div>
          <div style={{ width: "100%", height: 270 }}>
            <ResponsiveContainer>
              <BarChart data={stats.movement} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" />
                <YAxis tickFormatter={(v) => (v >= 1e6 ? `${v / 1e6}tr` : v >= 1e3 ? `${v / 1e3}k` : v)} width={48} />
                <Tooltip formatter={(v) => fmtMoney(v)} />
                <Legend />
                <Bar dataKey="import" name="Nhập" fill="#22c55e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="export" name="Xuất" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="inv-card">
          <div className="inv-card-head">
            <h4>Giá trị tồn theo loại</h4>
          </div>
          {stats.byCategory.length === 0 ? (
            <p className="inv-muted">Chưa có dữ liệu.</p>
          ) : (
            <ul className="inv-catlist">
              {stats.byCategory.map((c) => (
                <li key={c.category}>
                  <div>
                    <span>{CATEGORY_LABEL[c.category] || c.category} <small>({c.count})</small></span>
                    <b>{fmtMoney(c.value)}</b>
                  </div>
                  <div className="inv-bar">
                    <i style={{ width: `${(c.value / maxCat) * 100}%`, background: CATEGORY_COLOR[c.category] }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="inv-grid-2">
        <section className="inv-card">
          <div className="inv-card-head">
            <h4>Cần nhập thêm</h4>
            {stats.alerts.length > 0 && (
              <button className="inv-link" onClick={() => onGoList("low_stock")}>Xem tất cả</button>
            )}
          </div>
          {stats.alerts.length === 0 ? (
            <p className="inv-muted">Tất cả nguyên liệu đều trên mức tồn tối thiểu.</p>
          ) : (
            <ul className="inv-alerts">
              {stats.alerts.map((a) => {
                const pct = a.minStock > 0 ? Math.min(100, (a.quantity / a.minStock) * 100) : 0;
                return (
                  <li key={a._id}>
                    <div className="inv-alert-main">
                      <b>{a.name}</b>
                      <span>
                        Còn {fmtQty(a.quantity)} / tối thiểu {fmtQty(a.minStock)} {a.unit}
                      </span>
                      <div className="inv-bar">
                        <i style={{ width: `${pct}%`, background: a.status === "out_of_stock" ? "#ef4444" : "#f59e0b" }} />
                      </div>
                    </div>
                    <span className={`inv-badge ${a.status}`}>
                      {a.status === "out_of_stock" ? "Hết hàng" : "Sắp hết"}
                    </span>
                    {canOperate && (
                      <button className="inv-btn soft-green sm" onClick={() => onStock(a, "import")}>
                        <FaArrowDown /> Nhập
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="inv-card">
          <div className="inv-card-head">
            <h4>Hoạt động gần đây</h4>
            <button className="inv-link" onClick={onGoHistory}>Xem lịch sử</button>
          </div>
          {stats.recentTransactions.length === 0 ? (
            <p className="inv-muted">Chưa có giao dịch nào.</p>
          ) : (
            <ul className="inv-recent">
              {stats.recentTransactions.map((t) => (
                <li key={t._id}>
                  <span className={`inv-badge ${t.type}`}>{TYPE_LABEL[t.type]}</span>
                  <div>
                    <b>{t.ingredientName}</b>
                    <small>{fmtDateTime(t.createdAt)} · {t.createdByName || "—"}</small>
                  </div>
                  <span className={t.change > 0 ? "inv-plus" : "inv-minus"}>
                    {t.change > 0 ? "+" : ""}{fmtQty(t.change)} {t.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
