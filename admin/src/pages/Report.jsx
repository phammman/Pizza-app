import React, {
  useEffect,
  useMemo,
  useState,
} from "react";

import "../style/report.css";
import api from "../services/api";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

import {
  FaChartLine,
  FaShoppingCart,
  FaUsers,
  FaPercent,
  FaPizzaSlice,
  FaFire,
} from "react-icons/fa";

export default function Reports() {

  const [orders, setOrders] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [filter, setFilter] =
    useState("30days");

  // NEW
  const [chartSort, setChartSort] =
    useState("day");

  // =========================
  // FETCH ORDERS
  // =========================
  const fetchOrders =
    async () => {

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        const res =
          await api.get(
            "/orders/admin/all",
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

        setOrders(
          res.data.data
        );

      } catch (error) {

        console.log(error);

      } finally {

        setLoading(false);

      }

    };

  useRealtimeRefresh(fetchOrders, ["orders:changed"]);

  useEffect(() => {

    fetchOrders();

  }, []);

  // =========================
  // FILTER DATA
  // =========================
  const filteredOrders =
    useMemo(() => {

      const now =
        new Date();

      return orders.filter(
        (order) => {

          const orderDate =
            new Date(
              order.createdAt
            );

          const diffDays =
            (now - orderDate) /
            (
              1000 *
              60 *
              60 *
              24
            );

          if (
            filter ===
            "today"
          ) {

            return (
              orderDate.toDateString() ===
              now.toDateString()
            );

          }

          if (
            filter ===
            "7days"
          ) {

            return (
              diffDays <= 7
            );

          }

          if (
            filter ===
            "30days"
          ) {

            return (
              diffDays <= 30
            );

          }

          if (
            filter ===
            "thisMonth"
          ) {

            return (

              orderDate.getMonth() ===
                now.getMonth()

              &&

              orderDate.getFullYear() ===
                now.getFullYear()

            );

          }

          return true;

        }
      );

    }, [
      orders,
      filter,
    ]);

  // =========================
  // VALID ORDERS
  // =========================
  const validOrders =
    filteredOrders.filter(
      (o) =>
        o.status !==
        "cancelled"
    );

  // =========================
  // STATS
  // =========================
  const revenue =
    validOrders.reduce(
      (
        sum,
        order
      ) =>
        sum +
        order.totalPrice,
      0
    );

  const totalOrders =
    validOrders.length;

  const totalCustomers =
    new Set(

      validOrders.map(
        (o) =>
          o.user?._id
      )

    ).size;

  const cancelledOrders =
    filteredOrders.filter(
      (o) =>
        o.status ===
        "cancelled"
    ).length;

  const cancelRate =
    filteredOrders.length > 0

      ? (
          (

            cancelledOrders /
            filteredOrders.length

          ) * 100
        ).toFixed(1)

      : 0;

  // =========================
  // CHART DATA
  // =========================
  const chartData =
    useMemo(() => {

      // =====================
      // SORT BY DAY
      // =====================
      if (
        chartSort ===
        "day"
      ) {

        const map = {};

        validOrders.forEach(
          (order) => {

            const date =
              new Date(
                order.createdAt
              );

            const key =
              `${date.getDate()}/${
                date.getMonth() + 1
              }`;

            if (!map[key]) {

              map[key] = 0;

            }

            map[key] +=
              order.totalPrice;

          }
        );

        return Object.keys(
          map
        ).map((key) => ({

          label: key,
          value: map[key],

        }));

      }

      // =====================
      // SORT BY WEEK
      // =====================
      if (
        chartSort ===
        "week"
      ) {

        const weeks = {};

        validOrders.forEach(
          (order) => {

            const date =
              new Date(
                order.createdAt
              );

            const firstDay =
              new Date(
                date.getFullYear(),
                0,
                1
              );

            const days =
              Math.floor(

                (
                  date -
                  firstDay
                ) /
                  (
                    24 *
                    60 *
                    60 *
                    1000
                  )

              );

            const week =
              Math.ceil(
                (
                  days +
                  firstDay.getDay() +
                  1
                ) / 7
              );

            const key =
              `Tuần ${week}`;

            if (!weeks[key]) {

              weeks[key] = 0;

            }

            weeks[key] +=
              order.totalPrice;

          }
        );

        return Object.keys(
          weeks
        ).map((key) => ({

          label: key,
          value: weeks[key],

        }));

      }

      // =====================
      // SORT BY MONTH
      // =====================
      if (
        chartSort ===
        "month"
      ) {

        const months = {};

        validOrders.forEach(
          (order) => {

            const date =
              new Date(
                order.createdAt
              );

            const key =
              `T${
                date.getMonth() + 1
              }/${
                date.getFullYear()
              }`;

            if (!months[key]) {

              months[key] = 0;

            }

            months[key] +=
              order.totalPrice;

          }
        );

        return Object.keys(
          months
        ).map((key) => ({

          label: key,
          value: months[key],

        }));

      }

      return [];

    }, [
      validOrders,
      chartSort,
    ]);

  const maxRevenue =
    Math.max(

      ...chartData.map(
        (d) => d.value
      ),

      1

    );

  // =========================
  // TOP PRODUCTS
  // =========================
  const productMap = {};

  validOrders.forEach(
    (order) => {

      order.items.forEach(
        (item) => {

          const name =
            item.product?.name;

          if (!name) return;

          if (
            !productMap[name]
          ) {

            productMap[name] = {

              name,
              quantity: 0,
              revenue: 0,

            };

          }

          const unitPrice =

            item.sizePrice ||

            item.price ||

            item.product?.sizes?.find(
              (s) =>
                s.size ===
                item.size
            )?.price ||

            item.product?.price ||

            0;

          productMap[name].quantity +=
            item.quantity;

          productMap[name].revenue +=

            item.quantity *
            unitPrice;

        }
      );

    }
  );

  const topProducts =
    Object.values(
      productMap
    )
      .sort(
        (a, b) =>
          b.quantity -
          a.quantity
      )
      .slice(0, 5);

  const totalQuantity =
    topProducts.reduce(
      (
        sum,
        p
      ) =>
        sum +
        p.quantity,
      0
    );

  if (loading) {

    return (
      <h2>
        Loading...
      </h2>
    );

  }

  return (

    <div className="reports-wrapper">

      {/* HEADER */}
      <div className="reports-header">

        <h2>
          Báo cáo & Thống kê
        </h2>

        <p className="reports-date">

          {new Date().toLocaleDateString(
            "vi-VN"
          )}

        </p>

      </div>

      {/* FILTER */}
      <div className="filter-bar">

        {/* TIME FILTER */}
        <select
          className="filter-select"
          value={filter}
          onChange={(e) =>
            setFilter(
              e.target.value
            )
          }
        >

          <option value="today">
            Hôm nay
          </option>

          <option value="7days">
            7 ngày qua
          </option>

          <option value="30days">
            30 ngày qua
          </option>

          <option value="thisMonth">
            Tháng này
          </option>

        </select>

        {/* CHART SORT */}
        <select
          className="filter-select"
          value={chartSort}
          onChange={(e) =>
            setChartSort(
              e.target.value
            )
          }
        >

          <option value="day">
            Biểu đồ theo ngày
          </option>

          <option value="week">
            Biểu đồ theo tuần
          </option>

          <option value="month">
            Biểu đồ theo tháng
          </option>

        </select>

      </div>

      {/* STATS */}
      <div className="stats-grid">

        <div className="stat-card">

          <div className="stat-icon green">
            <FaChartLine />
          </div>

          <div>

            <p className="stat-label">
              Doanh thu
            </p>

            <h3 className="stat-value">

              {revenue.toLocaleString(
                "vi-VN"
              )}
              đ

            </h3>

          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon blue">
            <FaShoppingCart />
          </div>

          <div>

            <p className="stat-label">
              Đơn hàng
            </p>

            <h3 className="stat-value">

              {totalOrders}

            </h3>

          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon orange">
            <FaUsers />
          </div>

          <div>

            <p className="stat-label">
              Khách hàng
            </p>

            <h3 className="stat-value">

              {totalCustomers}

            </h3>

          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon purple">
            <FaPercent />
          </div>

          <div>

            <p className="stat-label">
              Tỉ lệ hủy đơn
            </p>

            <h3 className="stat-value">

              {cancelRate}%

            </h3>

          </div>

        </div>

      </div>

      {/* CHART */}
      <div className="chart-section">

        <div className="section-header">

          <h2>
            Biểu đồ doanh thu
          </h2>

        </div>

        <div className="chart-box">

          {chartData.map(
            (
              item,
              index
            ) => {

              const height =

                (

                  item.value /
                  maxRevenue

                ) * 220;

              return (

                <div
                  key={index}
                  className="bar-container"
                >

                  <div className="bar-value">

                    {item.value > 0

                      ? item.value >=
                        1000000

                        ? `${(
                            item.value /
                            1000000
                          ).toFixed(1)}tr`

                        : `${(
                            item.value /
                            1000
                          ).toFixed(0)}k`

                      : "0"}

                  </div>

                  <div
                    className="bar"
                    style={{
                      height:
                        `${height}px`,
                    }}
                  ></div>

                  <div className="bar-label">

                    {item.label}

                  </div>

                </div>

              );

            }
          )}

        </div>

      </div>

      {/* TOP PRODUCTS */}
      <div className="top-products">

        <div className="section-header">

          <h2>

            <FaFire />

            Pizza bán chạy nhất

          </h2>

        </div>

        <table className="top-table">

          <thead>

            <tr>

              <th>
                Tên món
              </th>

              <th>
                Số lượng
              </th>

              <th>
                Doanh thu
              </th>

              <th>
                Tỷ lệ
              </th>

            </tr>

          </thead>

          <tbody>

            {topProducts.map(
              (
                product,
                index
              ) => {

                const ratio =
                  totalQuantity > 0

                    ? (
                        (
                          product.quantity /
                          totalQuantity
                        ) * 100
                      ).toFixed(1)

                    : 0;

                return (

                  <tr key={index}>

                    <td className="product-name">

                      <FaPizzaSlice className="product-icon" />

                      {product.name}

                    </td>

                    <td>

                      {product.quantity}

                    </td>

                    <td className="revenue">

                      {product.revenue.toLocaleString(
                        "vi-VN"
                      )}
                      đ

                    </td>

                    <td className="ratio">

                      {ratio}%

                    </td>

                  </tr>

                );

              }
            )}

          </tbody>

        </table>

      </div>

    </div>

  );

}