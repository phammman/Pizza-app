import { createElement, useCallback, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaBoxes,
  FaChartLine,
  FaCheckCircle,
  FaClock,
  FaClipboardList,
  FaExclamationTriangle,
  FaMoneyBillWave,
  FaPizzaSlice,
  FaSyncAlt,
} from "react-icons/fa";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../services/api";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import "../style/dashboard-overview.css";

const ORDER_STATUSES = [
  { key: "pending", label: "Chờ xác nhận", color: "#e9a23b" },
  { key: "confirmed", label: "Đã xác nhận", color: "#4b8be8" },
  { key: "shipping", label: "Đang giao", color: "#8b6bd6" },
  { key: "done", label: "Hoàn thành", color: "#2ca875" },
  { key: "cancelled", label: "Đã hủy", color: "#e36a6a" },
];

const PERIOD_OPTIONS = [
  { key: "today", label: "Hôm nay" },
  { key: "7days", label: "7 ngày gần nhất" },
  { key: "30days", label: "30 ngày gần nhất" },
  { key: "month", label: "Tháng này" },
];

const formatDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const formatMoney = (value) =>
  `${Number(value || 0).toLocaleString("vi-VN")} đ`;

const getDateRange = (period, today) => {
  const end = new Date(`${today}T00:00:00`);
  const start = new Date(end);
  if (period === "7days") start.setDate(start.getDate() - 6);
  if (period === "30days") start.setDate(start.getDate() - 29);
  if (period === "month") start.setDate(1);
  return { from: formatDate(start), to: today };
};

const orderStatusLabel = (status) =>
  ORDER_STATUSES.find((item) => item.key === status)?.label || "Không xác định";

const getImageUrl = (image) => {
  if (!image) return "";
  if (/^(https?:)?\/\//i.test(image) || image.startsWith("data:")) return image;
  const apiRoot = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, "");
  return `${apiRoot}/${image.replace(/^\/+/, "")}`;
};

function MetricCard({ icon: Icon, label, value, note, tone }) {
  return (
    <article className={`dashboard-metric ${tone}`}>
      <span className="dashboard-metric-icon">{createElement(Icon, { "aria-hidden": true })}</span>
      <div className="dashboard-metric-copy">
        <p>{label}</p>
        <strong>{value}</strong>
        <small>{note}</small>
      </div>
    </article>
  );
}

function PanelHeading({ icon: Icon, title, note, action }) {
  return (
    <div className="dashboard-panel-heading">
      <div className="dashboard-panel-title">
        {Icon && <span>{createElement(Icon, { "aria-hidden": true })}</span>}
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

function EmptyState({ children }) {
  return <div className="dashboard-empty">{children}</div>;
}

export default function Dashboard() {
  const today = formatDate(new Date());
  const [period, setPeriod] = useState("7days");
  const [dashboardStats, setDashboardStats] = useState(null);
  const [report, setReport] = useState(null);
  const [inventory, setInventory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(0);

  const timezoneOffset = -new Date().getTimezoneOffset();

  const fetchDashboard = useCallback(async (selectedPeriod = period) => {
    const currentRequest = ++requestId.current;
    const selectedRange = getDateRange(selectedPeriod, today);
    setRefreshing(true);
    setError("");

    const reportParams = {
      groupBy: "day",
      timezoneOffset,
    };
    const requests = [
      api.get("/dashboard/stats"),
      api.get("/dashboard/reports", { params: { ...selectedRange, ...reportParams } }),
      api.get("/inventory/stats"),
    ];
    const [statsResult, reportResult, inventoryResult] =
      await Promise.allSettled(requests);

    if (currentRequest !== requestId.current) return;

    if (statsResult.status === "fulfilled") {
      setDashboardStats(statsResult.value.data.data);
    } else {
      setDashboardStats(null);
    }

    if (reportResult.status === "fulfilled") {
      setReport(reportResult.value.data.data);
    } else {
      setReport(null);
      setError(
        reportResult.reason.response?.data?.message ||
          "Không thể tải dữ liệu tổng quan. Vui lòng thử lại.",
      );
    }

    if (inventoryResult.status === "fulfilled") {
      setInventory(inventoryResult.value.data.data);
    } else {
      setInventory(null);
    }

    setLoading(false);
    setRefreshing(false);
  }, [period, today, timezoneOffset]);

  const range = useMemo(() => getDateRange(period, today), [period, today]);

  useRealtimeRefresh(
    fetchDashboard,
    ["orders:changed", "inventory:changed", "dashboard:changed"],
    true,
  );

  const revenueChart = useMemo(() => {
    if (!report) return [];

    const revenueByDate = new Map(
      (report?.performance || []).map((item) => [item.period, item.revenue]),
    );
    const result = [];
    const current = new Date(`${range.from}T00:00:00`);
    const end = new Date(`${range.to}T00:00:00`);

    while (current <= end) {
      const key = formatDate(current);
      result.push({
        date: key,
        day: current.toLocaleDateString("vi-VN", {
          day: "2-digit",
          month: "2-digit",
        }),
        revenue: revenueByDate.get(key) || 0,
      });
      current.setDate(current.getDate() + 1);
    }

    return result;
  }, [report, range]);

  const statusCounts = useMemo(() => {
    const counts = new Map(
      (report?.ordersByStatus || []).map(({ status, count }) => [status, count]),
    );
    counts.set("cancelled", report?.summary?.cancelledOrders || 0);
    return ORDER_STATUSES.map((status) => ({
      ...status,
      count: counts.get(status.key) || 0,
    }));
  }, [report]);

  const totalOrdersInRange = report
    ? (Number(report.summary?.orders) || 0) +
      (Number(report.summary?.cancelledOrders) || 0)
    : 0;
  const selectedPeriodLabel =
    PERIOD_OPTIONS.find((option) => option.key === period)?.label || "kỳ đã chọn";
  const periodNote = `Kỳ lọc: ${range.from === range.to ? range.from : `${range.from} – ${range.to}`}`;
  const recentOrders = dashboardStats?.latestOrders || [];
  const topProducts = report?.topProducts?.slice(0, 5) || [];
  const stockAlerts = inventory?.alerts || [];

  const retry = () => {
    setLoading(true);
    void fetchDashboard();
  };

  return (
    <main className="dashboard-overview">
      <header className="dashboard-overview-header">
        <div>
          {/* <span className="dashboard-eyebrow">MANAX · QUẢN TRỊ CỬA HÀNG</span> */}
          <h1>Tổng quan cửa hàng</h1>
          <p>
            <span className="dashboard-live-dot" />
            {new Date().toLocaleDateString("vi-VN", {
              weekday: "long",
              day: "2-digit", 
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="dashboard-header-actions">
          <label className="dashboard-period-select">
            <span>Thời gian</span>
            <select
              value={period}
              onChange={(event) => {
                const nextPeriod = event.target.value;
                setPeriod(nextPeriod);
                setReport(null);
                setLoading(true);
                void fetchDashboard(nextPeriod);
              }}
            >
              {PERIOD_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>{option.label}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="dashboard-refresh"
            onClick={retry}
            disabled={refreshing}
            aria-label="Làm mới dữ liệu"
          >
            <FaSyncAlt className={refreshing ? "is-spinning" : ""} />
          </button>
        </div>
      </header>

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={retry}>Thử lại</button>
        </div>
      )}

      <section className="dashboard-metrics" aria-label={`Thống kê ${selectedPeriodLabel}`}>
        <MetricCard
          icon={FaMoneyBillWave}
          label={`Doanh thu · ${selectedPeriodLabel}`}
          value={report ? formatMoney(report.summary?.revenue) : "—"}
          note={periodNote}
          tone="green"
        />
        <MetricCard
          icon={FaClipboardList}
          label={`Đơn hàng · ${selectedPeriodLabel}`}
          value={report ? totalOrdersInRange.toLocaleString("vi-VN") : "—"}
          note="Tất cả trạng thái"
          tone="blue"
        />
        <MetricCard
          icon={FaClock}
          label="Chờ xác nhận"
          value={report ? (statusCounts.find((item) => item.key === "pending")?.count || 0).toLocaleString("vi-VN") : "—"}
          note={`Trong ${selectedPeriodLabel.toLowerCase()}`}
          tone="orange"
        />
        <MetricCard
          icon={FaCheckCircle}
          label="Hoàn thành"
          value={report ? (statusCounts.find((item) => item.key === "done")?.count || 0).toLocaleString("vi-VN") : "—"}
          note={`Trong ${selectedPeriodLabel.toLowerCase()}`}
          tone="purple"
        />
      </section>

      {loading && !report ? (
        <div className="dashboard-loading">
          <span />
          Đang tải dữ liệu cửa hàng...
        </div>
      ) : (
        <>
          <section className="dashboard-main-grid">
            <article className="dashboard-panel dashboard-revenue-panel">
              <PanelHeading
                icon={FaChartLine}
                title="Doanh thu"
                note={`${range.from === range.to ? range.from : `${range.from} – ${range.to}`} · ${PERIOD_OPTIONS.find((option) => option.key === period)?.label}`}
                action={
                  <div className="dashboard-revenue-total">
                    <span>Tổng doanh thu</span>
                    <strong>{report ? formatMoney(report.summary?.revenue) : "—"}</strong>
                  </div>
                }
              />
              {revenueChart.length ? (
                <div className="dashboard-revenue-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueChart} margin={{ top: 8, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="#edf0f5" strokeDasharray="4 4" />
                      <XAxis
                        dataKey="day"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#8791a2", fontSize: 11 }}
                        interval={period === "month" ? 4 : "preserveStartEnd"}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        tick={{ fill: "#8791a2", fontSize: 10 }}
                        tickFormatter={(value) =>
                          value >= 1_000_000
                            ? `${(value / 1_000_000).toFixed(0)}tr`
                            : value >= 1_000
                              ? `${(value / 1_000).toFixed(0)}k`
                              : value
                        }
                      />
                      <Tooltip
                        cursor={{ fill: "#f7f8fb" }}
                        labelFormatter={(label, payload) =>
                          payload?.[0]?.payload?.date
                            ? new Date(`${payload[0].payload.date}T00:00:00`).toLocaleDateString("vi-VN", {
                                weekday: "long",
                                day: "2-digit",
                                month: "long",
                              })
                            : label
                        }
                        formatter={(value) => [formatMoney(value), "Doanh thu"]}
                        contentStyle={{
                          border: "1px solid #e8ecf2",
                          borderRadius: 10,
                          boxShadow: "0 8px 24px rgba(27,39,61,.1)",
                        }}
                      />
                      <Bar dataKey="revenue" fill="#e85d49" radius={[5, 5, 0, 0]} maxBarSize={34} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyState>
                  {report
                    ? "Chưa có dữ liệu doanh thu trong khoảng này."
                    : "Không thể tải dữ liệu doanh thu."}
                </EmptyState>
              )}
            </article>

            <article className="dashboard-panel dashboard-status-panel">
              <PanelHeading
                icon={FaClipboardList}
                title="Trạng thái đơn hàng"
                note={report
                  ? `${totalOrdersInRange.toLocaleString("vi-VN")} đơn trong kỳ`
                  : "Không có dữ liệu"}
              />
              {report && totalOrdersInRange ? (
                <>
                  <div className="dashboard-status-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusCounts.filter((item) => item.count > 0)}
                          dataKey="count"
                          nameKey="label"
                          innerRadius="62%"
                          outerRadius="88%"
                          paddingAngle={3}
                          stroke="none"
                        >
                          {statusCounts.filter((item) => item.count > 0).map((item) => (
                            <Cell key={item.key} fill={item.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value, name) => [`${value} đơn`, name]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="dashboard-donut-total">
                      <strong>{totalOrdersInRange}</strong>
                      <span>Tổng đơn</span>
                    </div>
                  </div>
                  <div className="dashboard-status-legend">
                    {statusCounts.map((item) => (
                      <div className="dashboard-status-row" key={item.key}>
                        <span className="dashboard-status-name">
                          <i style={{ backgroundColor: item.color }} />
                          {item.label}
                        </span>
                        <strong>{item.count}</strong>
                        <small>
                          {totalOrdersInRange
                            ? `${((item.count / totalOrdersInRange) * 100).toFixed(0)}%`
                            : "0%"}
                        </small>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <EmptyState>
                  {report
                    ? "Chưa có đơn hàng trong khoảng thời gian này."
                    : "Không thể tải dữ liệu đơn hàng."}
                </EmptyState>
              )}
            </article>
          </section>

          <section className="dashboard-secondary-grid">
            <article className="dashboard-panel">
              <PanelHeading
                icon={FaPizzaSlice}
                title="Sản phẩm bán chạy"
                note="Top 5 theo số lượng đã bán"
                action={<Link className="dashboard-panel-link" to="/products">Sản phẩm <FaArrowRight /></Link>}
              />
              {topProducts.length ? (
                <div className="dashboard-products-list">
                  {topProducts.map((product, index) => (
                    <div className="dashboard-product-row" key={product.id}>
                      <span className="dashboard-product-rank">{String(index + 1).padStart(2, "0")}</span>
                      {product.image ? (
                        <img
                          className="dashboard-product-image"
                          src={getImageUrl(product.image)}
                          alt=""
                          loading="lazy"
                        />
                      ) : (
                        <span className="dashboard-product-placeholder"><FaPizzaSlice /></span>
                      )}
                      <div className="dashboard-product-info">
                        <strong title={product.name}>{product.name}</strong>
                        <span>{Number(product.quantity || 0).toLocaleString("vi-VN")} sản phẩm</span>
                      </div>
                      <strong className="dashboard-product-revenue">{formatMoney(product.revenue)}</strong>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState>
                  {report
                    ? "Chưa có sản phẩm bán ra trong kỳ."
                    : "Không thể tải dữ liệu sản phẩm."}
                </EmptyState>
              )}
            </article>

            <article className="dashboard-panel dashboard-stock-panel">
              <PanelHeading
                icon={FaBoxes}
                title="Cảnh báo tồn kho"
                note="Nguyên liệu đang ở mức cần bổ sung"
                action={<Link className="dashboard-panel-link" to="/inventory">Quản lý kho <FaArrowRight /></Link>}
              />
              <div className="dashboard-stock-summary">
                <div className="dashboard-stock-count low">
                  <span><FaExclamationTriangle /> Sắp hết</span>
                  <strong>{inventory ? Number(inventory.lowStock || 0).toLocaleString("vi-VN") : "—"}</strong>
                </div>
                <div className="dashboard-stock-count empty">
                  <span><FaExclamationTriangle /> Đã hết</span>
                  <strong>{inventory ? Number(inventory.outOfStock || 0).toLocaleString("vi-VN") : "—"}</strong>
                </div>
              </div>
              {stockAlerts.length ? (
                <div className="dashboard-stock-list">
                  {stockAlerts.slice(0, 5).map((ingredient) => {
                    const outOfStock = Number(ingredient.quantity) <= 0;
                    return (
                      <div className="dashboard-stock-row" key={ingredient._id}>
                        <span className={`dashboard-stock-indicator ${outOfStock ? "empty" : "low"}`} />
                        <strong title={ingredient.name}>{ingredient.name}</strong>
                        <span className="dashboard-stock-quantity">
                          {Number(ingredient.quantity || 0).toLocaleString("vi-VN")} {ingredient.unit}
                        </span>
                        <span className={`dashboard-stock-badge ${outOfStock ? "empty" : "low"}`}>
                          {outOfStock ? "Đã hết" : "Sắp hết"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState>{inventory ? "Kho đang ở mức an toàn." : "Không thể tải dữ liệu tồn kho."}</EmptyState>
              )}
            </article>
          </section>

          <section className="dashboard-panel dashboard-recent-panel">
            <PanelHeading
              icon={FaClock}
              title="Đơn hàng gần đây"
              note="5 đơn hàng mới nhất"
              action={<Link className="dashboard-panel-link" to="/orders">Tất cả đơn hàng <FaArrowRight /></Link>}
            />
            {recentOrders.length ? (
              <div className="dashboard-table-scroll">
                <table className="dashboard-recent-table">
                  <thead>
                    <tr>
                      <th>Mã đơn</th>
                      <th>Khách hàng</th>
                      <th>Thời gian đặt</th>
                      <th>Tổng tiền</th>
                      <th>Trạng thái</th>
                      <th><span className="dashboard-sr-only">Chi tiết</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.map((order) => (
                      <tr key={order._id}>
                        <td className="dashboard-order-id">#{String(order._id).slice(-7)}</td>
                        <td>
                          <strong className="dashboard-customer">{order.customerName || order.user?.name || "Khách hàng"}</strong>
                          <small>{order.phone || order.user?.phone || ""}</small>
                        </td>
                        <td>
                          {new Date(order.createdAt).toLocaleDateString("vi-VN")}
                          <small>{new Date(order.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}</small>
                        </td>
                        <td className="dashboard-order-total">{formatMoney(order.totalPrice)}</td>
                        <td>
                          <span className={`dashboard-order-status ${order.status}`}>
                            {orderStatusLabel(order.status)}
                          </span>
                        </td>
                        <td>
                          <Link
                            className="dashboard-detail-link"
                            to={`/admin/orders/${order._id}`}
                            aria-label={`Xem đơn hàng ${String(order._id).slice(-7)}`}
                          >
                            <FaArrowRight />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState>{dashboardStats ? "Chưa có đơn hàng gần đây." : "Không thể tải danh sách đơn hàng."}</EmptyState>
            )}
          </section>
        </>
      )}

      <nav className="dashboard-quick-links" aria-label="Điều hướng nhanh">
        <Link to="/orders"><FaClipboardList /> Quản lý đơn hàng <FaArrowRight /></Link>
        <Link to="/products"><FaPizzaSlice /> Quản lý sản phẩm <FaArrowRight /></Link>
        <Link to="/inventory"><FaBoxes /> Kho nguyên liệu <FaArrowRight /></Link>
        <Link to="/pos"><FaMoneyBillWave /> Bán hàng tại quầy <FaArrowRight /></Link>
        <Link to="/report"><FaChartLine /> Báo cáo thống kê <FaArrowRight /></Link>
      </nav>
    </main>
  );
}
