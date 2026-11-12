import { createElement, useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  FaBoxes,
  FaChartLine,
  FaClipboardList,
  FaCoins,
  FaFire,
  FaUsers,
} from "react-icons/fa";
import api from "../services/api";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import "../style/report.css";

const formatDate = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const formatMoney = (value) => `${Number(value || 0).toLocaleString("vi-VN")} đ`;
const currentDate = new Date();
const currentYear = currentDate.getFullYear();
const clientTimezoneOffset = -currentDate.getTimezoneOffset();

function StatCard({ icon: Icon, label, value, note, tone }) {
  return (
    <article className="report-stat-card">
      <span className={`report-stat-icon ${tone}`}>{createElement(Icon)}</span>
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {note && <small>{note}</small>}
      </div>
    </article>
  );
}

function EmptyChart() {
  return <p className="report-empty">Không có dữ liệu trong khoảng thời gian này.</p>;
}

export default function Reports() {
  const [periodType, setPeriodType] = useState("month");
  const [month, setMonth] = useState(formatDate(currentDate).slice(0, 7));
  const [year, setYear] = useState(String(currentYear));
  const [customFrom, setCustomFrom] = useState(formatDate(currentDate));
  const [customTo, setCustomTo] = useState(formatDate(currentDate));
  const [groupBy, setGroupBy] = useState("day");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const range = useMemo(() => {
    if (periodType === "year") {
      return { from: `${year}-01-01`, to: `${year}-12-31` };
    }
    if (periodType === "custom") {
      return { from: customFrom, to: customTo };
    }
    const [selectedYear, selectedMonth] = month.split("-").map(Number);
    const lastDay = new Date(Date.UTC(selectedYear, selectedMonth, 0)).getUTCDate();
    return {
      from: `${month}-01`,
      to: `${month}-${String(lastDay).padStart(2, "0")}`,
    };
  }, [periodType, year, month, customFrom, customTo]);

  const fetchReport = useCallback(async () => {
    if (!range.from || !range.to || range.from > range.to) {
      setError("Vui lòng chọn khoảng ngày hợp lệ.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await api.get("/dashboard/reports", {
        params: { ...range, groupBy, timezoneOffset: clientTimezoneOffset },
      });
      setReport(response.data.data);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Không thể tải báo cáo. Vui lòng thử lại.",
      );
    } finally {
      setLoading(false);
    }
  }, [range, groupBy]);

  useEffect(() => {
    void fetchReport();
  }, [fetchReport]);

  useRealtimeRefresh(fetchReport, ["orders:changed", "inventory:changed"], false);

  const summary = report?.summary;
  const performance = report?.performance || [];
  const stock = report?.stock;
  const moneyTick = (value) =>
    value >= 1_000_000
      ? `${(value / 1_000_000).toFixed(0)}tr`
      : value >= 1_000
        ? `${(value / 1_000).toFixed(0)}k`
        : value;

  return (
    <main className="reports-wrapper">
      <header className="reports-header">
        <div>
          <h2>Báo cáo &amp; Thống kê</h2>
          <p>Phân tích doanh thu, đơn hàng, khách hàng và tình hình kho.</p>
        </div>
        <button className="report-refresh" type="button" onClick={fetchReport} disabled={loading}>
          {loading ? "Đang tải..." : "Làm mới"}
        </button>
      </header>

      <section className="report-filters" aria-label="Bộ lọc thời gian báo cáo">
        <label>
          Khoảng thống kê
          <select value={periodType} onChange={(event) => setPeriodType(event.target.value)}>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
            <option value="custom">Tùy chỉnh khoảng ngày</option>
          </select>
        </label>

        {periodType === "month" && (
          <label>
            Tháng
            <input type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
        )}

        {periodType === "year" && (
          <label>
            Năm
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              {Array.from({ length: 11 }, (_, index) => String(currentYear - index)).map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
        )}

        {periodType === "custom" && (
          <>
            <label>
              Từ ngày
              <input type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} />
            </label>
            <label>
              Đến ngày
              <input type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} />
            </label>
          </>
        )}

        <label>
          Chi tiết biểu đồ
          <select value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>
            <option value="day">Theo ngày</option>
            <option value="month">Theo tháng</option>
            <option value="year">Theo năm</option>
          </select>
        </label>
        <p className="report-range">
          {range.from && range.to
            ? `${new Date(`${range.from}T00:00:00`).toLocaleDateString("vi-VN")} – ${new Date(`${range.to}T00:00:00`).toLocaleDateString("vi-VN")}`
            : ""}
        </p>
      </section>

      {error && <div className="report-error" role="alert">{error}</div>}
      {loading && !report ? (
        <div className="report-loading">Đang tải dữ liệu báo cáo...</div>
      ) : (
        <>
          {loading && <p className="report-updating">Đang cập nhật dữ liệu...</p>}
          <section className="report-stat-grid">
            <StatCard
              icon={FaCoins}
              tone="green"
              label="Doanh thu"
              value={formatMoney(summary?.revenue)}
              note={`Tiền món ${formatMoney(summary?.productRevenue)}`}
            />
            <StatCard
              icon={FaChartLine}
              tone="purple"
              label="Lợi nhuận ước tính"
              value={formatMoney(summary?.profit)}
              note={`Giá vốn ghi nhận ${formatMoney(summary?.ingredientCost)}`}
            />
            <StatCard
              icon={FaClipboardList}
              tone="blue"
              label="Đơn hàng hợp lệ"
              value={Number(summary?.orders || 0).toLocaleString("vi-VN")}
              note={`${summary?.cancelledOrders || 0} đơn đã hủy · ${Number(summary?.cancellationRate || 0).toFixed(1)}%`}
            />
            <StatCard
              icon={FaUsers}
              tone="orange"
              label="Khách hàng online"
              value={Number(summary?.customers || 0).toLocaleString("vi-VN")}
              note={`${summary?.repeatCustomers || 0} khách mua nhiều lần · ${summary?.newCustomers || 0} tài khoản mới`}
            />
            <StatCard
              icon={FaBoxes}
              tone="teal"
              label="Giá trị tồn kho hiện tại"
              value={formatMoney(stock?.inventoryValue)}
              note={`${stock?.activeIngredients || 0} nguyên liệu đang hoạt động`}
            />
            <StatCard
              icon={FaFire}
              tone="red"
              label="Giá trị xuất kho"
              value={formatMoney(stock?.exportedValue)}
              note={`Giá vốn theo đơn ${formatMoney(stock?.consumedIngredientCost)}`}
            />
          </section>

          <p className="report-disclaimer">
            Lợi nhuận là ước tính từ doanh thu món trừ giá vốn nguyên liệu đã được ghi nhận khi trừ kho;
            không bao gồm chi phí vận hành khác. Độ bao phủ giá vốn: {Number(summary?.costCoverage || 0).toFixed(1)}%.
          </p>

          <section className="report-panel">
            <div className="report-section-heading">
              <div>
                <h3>Hiệu quả kinh doanh theo thời gian</h3>
                <p>Đối chiếu doanh thu, lợi nhuận ước tính và số đơn.</p>
              </div>
              <div className="report-summary-inline">
                <span>Giá trị đơn TB <b>{formatMoney(summary?.averageOrderValue)}</b></span>
                <span>Tỷ lệ hủy <b>{Number(summary?.cancellationRate || 0).toFixed(1)}%</b></span>
              </div>
            </div>
            {performance.length ? (
              <div className="report-chart">
                <ResponsiveContainer>
                  <ComposedReportChart data={performance} moneyTick={moneyTick} />
                </ResponsiveContainer>
              </div>
            ) : <EmptyChart />}
          </section>

          <div className="report-two-columns">
            <section className="report-panel">
              <div className="report-section-heading">
                <div><h3>Đơn hàng theo trạng thái</h3><p>Đơn hợp lệ theo thời gian đã chọn.</p></div>
              </div>
              {report?.ordersByStatus?.length ? (
                <div className="report-chart report-chart-short">
                  <ResponsiveContainer>
                    <BarChart data={report.ordersByStatus}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="status" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="count" name="Số đơn" fill="#4385f5" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <EmptyChart />}
            </section>

            <section className="report-panel">
              <div className="report-section-heading">
                <div><h3>Nguyên liệu &amp; tồn kho</h3><p>Tồn hiện tại và biến động trong kỳ.</p></div>
              </div>
              <div className="report-stock-summary">
                <div><b>{stock?.totalIngredients || 0}</b><span>Tổng nguyên liệu</span></div>
                <div><b>{stock?.lowStock || 0}</b><span>Sắp hết</span></div>
                <div><b>{stock?.outOfStock || 0}</b><span>Hết hàng</span></div>
                <div><b>{formatMoney(stock?.importedValue)}</b><span>Giá trị nhập kỳ này</span></div>
              </div>
              <h4 className="report-subheading">Cảnh báo tồn kho</h4>
              {stock?.lowStockItems?.length ? (
                <ul className="report-stock-list">
                  {stock.lowStockItems.map((item) => (
                    <li key={item.id}>
                      <span>{item.name}</span>
                      <b className={item.quantity <= 0 ? "stock-empty" : "stock-low"}>
                        {item.quantity} / {item.minStock} {item.unit}
                      </b>
                    </li>
                  ))}
                </ul>
              ) : <p className="report-empty compact">Không có nguyên liệu dưới mức tồn tối thiểu.</p>}
            </section>
          </div>

          <div className="report-two-columns">
            <section className="report-panel">
              <div className="report-section-heading">
                <div><h3>Sản phẩm bán chạy</h3><p>Xếp theo số lượng bán trong kỳ.</p></div>
              </div>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead><tr><th>Sản phẩm</th><th>Số lượng</th><th>Doanh thu món</th></tr></thead>
                  <tbody>
                    {report?.topProducts?.length ? report.topProducts.map((item) => (
                      <tr key={item.id}>
                        <td>{item.name}</td><td>{item.quantity}</td><td>{formatMoney(item.revenue)}</td>
                      </tr>
                    )) : <tr><td colSpan="3" className="report-empty-cell">Chưa có dữ liệu sản phẩm.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="report-panel">
              <div className="report-section-heading">
                <div><h3>Khách hàng có tài khoản</h3><p>Xếp theo tổng chi tiêu trong kỳ.</p></div>
              </div>
              <div className="report-table-wrap">
                <table className="report-table">
                  <thead><tr><th>Khách hàng</th><th>Số đơn</th><th>Chi tiêu</th></tr></thead>
                  <tbody>
                    {report?.topCustomers?.length ? report.topCustomers.map((customer) => (
                      <tr key={customer.id}>
                        <td>{customer.name}</td><td>{customer.orders}</td><td>{formatMoney(customer.spending)}</td>
                      </tr>
                    )) : <tr><td colSpan="3" className="report-empty-cell">Chưa có khách hàng trong kỳ.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className="report-panel">
            <div className="report-section-heading">
              <div><h3>Nguyên liệu tiêu hao theo đơn</h3><p>Dựa trên các đơn đã ghi nhận trừ kho.</p></div>
            </div>
            <div className="report-table-wrap">
              <table className="report-table">
                <thead><tr><th>Nguyên liệu</th><th>Lượng tiêu hao</th><th>Giá vốn ghi nhận</th></tr></thead>
                <tbody>
                  {stock?.topConsumed?.length ? stock.topConsumed.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td><td>{item.quantity.toLocaleString("vi-VN")} {item.unit}</td><td>{formatMoney(item.cost)}</td>
                    </tr>
                  )) : <tr><td colSpan="3" className="report-empty-cell">Chưa có dữ liệu tiêu hao trong kỳ.</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function ComposedReportChart({ data, moneyTick }) {
  return (
    <LineChart data={data}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey="period" />
      <YAxis yAxisId="money" tickFormatter={moneyTick} />
      <YAxis yAxisId="orders" orientation="right" allowDecimals={false} />
      <Tooltip formatter={(value, name) => (
        name === "Số đơn" ? value : formatMoney(value)
      )} />
      <Legend />
      <Line yAxisId="money" type="monotone" dataKey="revenue" name="Doanh thu" stroke="#2478ef" strokeWidth={2} dot={false} />
      <Line yAxisId="money" type="monotone" dataKey="profit" name="Lợi nhuận ước tính" stroke="#16a36a" strokeWidth={2} dot={false} />
      <Line yAxisId="orders" type="monotone" dataKey="orders" name="Số đơn" stroke="#f59e0b" strokeWidth={2} />
    </LineChart>
  );
}
