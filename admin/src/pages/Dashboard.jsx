import { useState } from "react";
import { Link } from "react-router-dom";
import "../style/dashboard.css";
import api from "../services/api";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

import {
  FaMoneyBillWave,
  FaClipboardList,
  FaUsers,
  FaPizzaSlice,
  FaExclamationTriangle,
} from "react-icons/fa";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function Dashboard() {

  const [stats, setStats] = useState(null);

  // =========================
  // FETCH DASHBOARD
  // =========================
  const fetchDashboard = async () => {
    try {
      const token = localStorage.getItem("token");
      const res = await api.get("/dashboard/stats", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setStats(res.data.data);
    } catch (error) {
      console.error(error);
    }
  };

  useRealtimeRefresh(fetchDashboard, ["dashboard:changed"], true);

  if (!stats) return <h2>Loading...</h2>;

  return (

    <div className="dashboard-wrapper">

      {/* HEADER */}
      <div className="dashboard-header">
        <h2>Tổng quan cửa hàng</h2>
        <p className="dashboard-date">
          Cập nhật hôm nay •{" "}
          {new Date().toLocaleDateString("vi-VN")}
        </p>
      </div>

      {/* KPI */}
      <div className="kpi-grid">

        <div className="kpi-card green">
          <FaMoneyBillWave className="kpi-icon" />
          <div>
            <p className="kpi-label">Tổng doanh thu</p>
            <h3 className="kpi-value">
              {Number(stats.revenue || 0).toLocaleString("vi-VN")}đ
            </h3>
          </div>
          <p className="kpi-change positive">Tổng doanh thu hệ thống</p>
        </div>

        <div className="kpi-card blue">
          <FaClipboardList className="kpi-icon" />
          <div>
            <p className="kpi-label">Tổng đơn hàng</p>
            <h3 className="kpi-value">{stats.totalOrders}</h3>
          </div>
          <p className="kpi-change positive">Đơn hàng đã tạo</p>
        </div>

        <div className="kpi-card orange">
          <FaUsers className="kpi-icon" />
          <div>
            <p className="kpi-label">Người dùng</p>
            <h3 className="kpi-value">{stats.totalUsers}</h3>
          </div>
          <p className="kpi-change positive">Tài khoản đã đăng ký</p>
        </div>

        <div className="kpi-card rose">
          <FaPizzaSlice className="kpi-icon" />
          <div>
            <p className="kpi-label">Sản phẩm</p>
            <h3 className="kpi-value">{stats.totalProducts}</h3>
          </div>
          <p className="kpi-change">Đang hoạt động</p>
        </div>

      </div>

      {/* REVENUE CHART */}
      <div className="section-card revenue-section">

        <div className="section-header">
          <h2>Doanh thu 7 ngày gần đây</h2>
          <select className="month-select">
            <option>7 ngày gần đây</option>
          </select>
        </div>

        <div style={{ width: "100%", height: "350px", marginTop: "20px" }}>
          <ResponsiveContainer>
            <BarChart data={stats.revenueByDay || []}>

              <CartesianGrid strokeDasharray="3 3" />

              <XAxis dataKey="day" />

              <YAxis
                tickFormatter={(value) =>
                  value >= 1000000
                    ? `${(value / 1000000).toFixed(1)}tr`
                    : `${(value / 1000).toFixed(0)}k`
                }
              />

              <Tooltip
                formatter={(value) =>
                  `${Number(value).toLocaleString("vi-VN")}đ`
                }
                labelFormatter={(label) => `Ngày ${label}`}
              />

              <Bar
                dataKey="revenue"
                fill="#ff6a7a"
                radius={[8, 8, 0, 0]}
              />

            </BarChart>
          </ResponsiveContainer>
        </div>

      </div>

      {/* BOTTOM */}
      <div className="bottom-row">

        {/* WARNING */}
        <div className="section-card warning-section">

          <div className="warning-header">
            <FaExclamationTriangle className="warning-icon" />
            <h2>Thông báo hệ thống</h2>
          </div>

          <ul className="warning-list">
            <li>Có {stats.totalOrders} đơn hàng trong hệ thống</li>
            <li>Có {stats.totalProducts} sản phẩm đang bán</li>
            <li>Có {stats.totalUsers} người dùng đã đăng ký</li>
          </ul>

        </div>

        {/* LATEST ORDERS */}
        <div className="section-card orders-section">

          <div className="section-header">
            <h2>Đơn hàng mới nhất</h2>
            <Link to="/orders" className="view-all-btn">
              Xem tất cả →
            </Link>
          </div>

          <table className="orders-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Khách hàng</th>
                <th>Tổng tiền</th>
                <th>Thời gian</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {stats.latestOrders?.map((order) => (
                <tr key={order._id}>

                  <td className="order-id">#{order._id.slice(-5)}</td>

                  <td>{order.user?.name || order.customerName}</td>

                  <td>
                    {Number(order.totalPrice || 0).toLocaleString("vi-VN")}đ
                  </td>

                  <td className="time">
                    {new Date(order.createdAt).toLocaleString("vi-VN")}
                  </td>

                  <td>
                    <span className={`status ${order.status}`}>
                      {order.status}
                    </span>
                  </td>

                </tr>
              ))}
            </tbody>
          </table>

        </div>

      </div>

    </div>

  );

}