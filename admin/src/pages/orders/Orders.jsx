import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";
import socket from "../../services/socket";
import "../../style/orders.css";
import { toast } from "react-toastify";

import {
  FaClipboardList,
  FaClock,
  FaTruck,
  FaCheckCircle,
} from "react-icons/fa";

import notificationSound from "../../assets/sounds/notification.mp3";

const STATUS = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  done: "Hoàn thành",
  cancelled: "Đã hủy",
};

export default function Orders() {

  const navigate = useNavigate();

  const [orders, setOrders] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [search, setSearch] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("all");

  const [dateFrom, setDateFrom] =
    useState("");

  const [dateTo, setDateTo] =
    useState("");

  const [sortField, setSortField] =
    useState("");

  const [sortOrder, setSortOrder] =
    useState("asc");

  const [selectedRows, setSelectedRows] =
    useState([]);

  const [expandedProducts, setExpandedProducts] =
    useState([]);

  // =========================
  // GET ITEM PRICE
  // =========================

 const getItemPrice = (item) => {

    // ưu tiên sizePrice lưu trong order
    if (item.sizePrice) {

      return item.sizePrice;

    }

    // fallback tìm theo size trong product.sizes
    if (
      item.size &&
      item.product?.sizes
    ) {

      const foundSize =
        item.product.sizes.find(
          (s) =>
            s.size === item.size
        );

      if (foundSize) {

        return foundSize.price;

      }

    }

    // fallback cuối cùng
    return item.product?.price || 0;

  };

  // =========================
  // FETCH ORDERS
  // =========================

  const fetchOrders = async () => {

    try {

      const token =
        localStorage.getItem("token");

      const res = await api.get(
        "/orders/admin/all",
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      setOrders(res.data.data);

    } catch (error) {

      console.log(error);

    } finally {

      setLoading(false);

    }

  };

  // =========================
  // SOCKET REALTIME
  // =========================

  useEffect(() => {
    fetchOrders();

    const handleOrdersChanged = ({ type } = {}) => {
      fetchOrders();
      if (type === "created") {
        const audio = new Audio(notificationSound);
        void audio.play().catch((error) => {
          console.warn("Không thể phát âm báo đơn hàng:", error);
        });
        toast.success("Có đơn hàng mới");
      } else if (type === "cancelled") {
        toast.warning("Có đơn hàng vừa bị hủy");
      }
    };
    const handleReconnect = () => fetchOrders();

    socket.on("orders:changed", handleOrdersChanged);
    window.addEventListener("realtime:resync", handleReconnect);

    return () => {
      socket.off("orders:changed", handleOrdersChanged);
      window.removeEventListener("realtime:resync", handleReconnect);
    };
  }, []);

  // =========================
  // UPDATE STATUS
  // =========================

  const updateStatus = async (orderId, status) => {
    try {
      const token = localStorage.getItem("token");
      const res = await api.put(
        `/orders/${orderId}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status } : o))
      );
      // toast.success(`Cập nhật trạng thái thành công`); // thêm
      // cảnh báo định mức (vd món chưa có định mức nguyên liệu)
      if (res.data.warning) toast.warning(res.data.warning);
    } catch (error) {
      console.log(error);
      // hiện đúng lý do từ server (vd: không đủ nguyên liệu)
      toast.error(error.response?.data?.message || `Cập nhật thất bại`); // thêm
    }
  };

  // =========================
  // FILTER + SEARCH + SORT
  // =========================

  const filteredOrders =
    useMemo(() => {

      let data = [...orders];

      if (search) {

        data = data.filter(
          (order) => {

            const keyword =
              search.toLowerCase();

            return (

              order.customerName
                ?.toLowerCase()
                .includes(keyword) ||

              order.phone
                ?.toLowerCase()
                .includes(keyword) ||

              order._id
                ?.toLowerCase()
                .includes(keyword)

            );

          }
        );

      }

      if (
        statusFilter !== "all"
      ) {

        data = data.filter(
          (o) =>
            o.status ===
            statusFilter
        );

      }

      const startDate = dateFrom
        ? new Date(`${dateFrom}T00:00:00`)
        : null;
      const endDateExclusive = dateTo
        ? new Date(`${dateTo}T00:00:00`)
        : null;
      if (endDateExclusive) {
        endDateExclusive.setDate(endDateExclusive.getDate() + 1);
      }

      if (startDate || endDateExclusive) {
        data = data.filter((order) => {
          const createdAt = new Date(order.createdAt);
          return (
            !Number.isNaN(createdAt.getTime()) &&
            (!startDate || createdAt >= startDate) &&
            (!endDateExclusive || createdAt < endDateExclusive)
          );
        });
      }

      if (sortField) {

        data.sort((a, b) => {

          let valueA =
            a[sortField];

          let valueB =
            b[sortField];

          if (
            sortField ===
            "totalPrice"
          ) {

            return sortOrder ===
              "asc"
              ? valueA - valueB
              : valueB - valueA;

          }

          if (
            sortField ===
            "createdAt"
          ) {

            return sortOrder ===
              "asc"

              ? new Date(
                  valueA
                ) -
                  new Date(
                    valueB
                  )

              : new Date(
                  valueB
                ) -
                  new Date(
                    valueA
                  );

          }

          valueA =
            valueA
              ?.toString()
              .toLowerCase();

          valueB =
            valueB
              ?.toString()
              .toLowerCase();

          if (
            sortOrder === "asc"
          ) {

            return valueA >
              valueB
              ? 1
              : -1;

          }

          return valueA <
            valueB
            ? 1
            : -1;

        });

      }

      return data;

    }, [
      orders,
      search,
      statusFilter,
      dateFrom,
      dateTo,
      sortField,
      sortOrder,
    ]);

  // =========================
  // SORT
  // =========================

  const handleSort = (
    field
  ) => {

    if (
      sortField === field
    ) {

      setSortOrder((prev) =>
        prev === "asc"
          ? "desc"
          : "asc"
      );

    } else {

      setSortField(field);

      setSortOrder("asc");

    }

  };

  // =========================
  // CHECKBOX
  // =========================

  const toggleCheckbox = (
    id
  ) => {

    setSelectedRows((prev) =>

      prev.includes(id)

        ? prev.filter(
            (item) =>
              item !== id
          )

        : [...prev, id]

    );

  };

  const toggleAll = () => {

    if (
      selectedRows.length ===
      filteredOrders.length
    ) {

      setSelectedRows([]);

    } else {

      setSelectedRows(

        filteredOrders.map(
          (o) => o._id
        )

      );

    }

  };

  // =========================
  // EXPAND PRODUCTS
  // =========================

  const toggleProducts = (
    id
  ) => {

    setExpandedProducts(
      (prev) =>

        prev.includes(id)

          ? prev.filter(
              (item) =>
                item !== id
            )

          : [...prev, id]

    );

  };

  return (

    <div className="orders-page">
      <h2 className="padv-title">
        Quản lý đơn hàng
      </h2>

      {/* STATS */}

      <div className="stats-grid">

        <div className="stat-card">

          <div className="stat-icon total">
            <FaClipboardList className="kpi-icon" />
          </div>

          <div className="stat-content">
            <span>Tổng đơn</span>
            <h3>{orders.length}</h3>
            <p>Tất cả đơn hàng</p>
          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon pending">
            <FaClock className="kpi-icon" />
          </div>

          <div className="stat-content">
            <span>
              Chờ xác nhận
            </span>

            <h3>
              {
                orders.filter(
                  (o) =>
                    o.status ===
                    "pending"
                ).length
              }
            </h3>

            <p>
              Đang chờ xử lý
            </p>

          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon shipping">
            <FaTruck className="kpi-icon" />
          </div>

          <div className="stat-content">
            <span>
              Đang giao
            </span>

            <h3>
              {
                orders.filter(
                  (o) =>
                    o.status ===
                    "shipping"
                ).length
              }
            </h3>

            <p>
              Đang vận chuyển
            </p>

          </div>

        </div>

        <div className="stat-card">

          <div className="stat-icon done">
            <FaCheckCircle className="kpi-icon" />
          </div>

          <div className="stat-content">
            <span>
              Hoàn thành
            </span>

            <h3>
              {
                orders.filter(
                  (o) =>
                    o.status ===
                    "done"
                ).length
              }
            </h3>

            <p>
              Đã hoàn tất
            </p>

          </div>

        </div>

      </div>

      {/* TOOLBAR */}

      <div className="table-toolbar">

        <div className="toolbar-left">
          <label className="orders-toolbar-field">
            <span>Trạng thái</span>
          <select
            value={
              statusFilter
            }
            onChange={(e) =>
              setStatusFilter(
                e.target.value
              )
            }
          >

            <option value="all">
              Tất cả trạng thái
            </option>

            <option value="pending">
              Chờ xác nhận
            </option>

            <option value="confirmed">
              Đã xác nhận
            </option>

            <option value="shipping">
              Đang giao
            </option>

            <option value="done">
              Hoàn thành
            </option>

            <option value="cancelled">
              Đã hủy
            </option>

          </select>
          </label>
        </div>

        <div className="orders-date-filter" role="group" aria-label="Lọc theo thời gian">
          <label>
            <span>Từ ngày</span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(event) => setDateFrom(event.target.value)}
              aria-label="Ngày bắt đầu"
            />
          </label>
          <label>
            <span>
              Đến ngày
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  className="orders-date-reset"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                >
                  Xóa
                </button>
              )}
            </span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
              aria-label="Ngày kết thúc"
            />
          </label>
        </div>

        <div className="toolbar-right">
          <label className="orders-toolbar-field">
            <span>Tìm kiếm đơn hàng</span>
          <input
            type="text"
            placeholder="Tìm theo mã đơn, tên, SĐT..."
            value={search}
            onChange={(e) =>
              setSearch(
                e.target.value
              )
            }
          />
          </label>
        </div>

      </div>

      {/* TABLE */}

      <div className="orders-table-wrapper">

        <table className="orders-table">

          <thead>

            <tr>

              <th>

                <input
                  type="checkbox"
                  checked={
                    selectedRows.length ===
                      filteredOrders.length &&

                    filteredOrders.length >
                      0
                  }
                  onChange={
                    toggleAll
                  }
                />

              </th>

              <th
                onClick={() =>
                  handleSort("_id")
                }
              >
                Mã đơn ↕
              </th>

              <th
                onClick={() =>
                  handleSort(
                    "customerName"
                  )
                }
              >
                Khách hàng ↕
              </th>

              <th>SĐT</th>

              <th>
                Địa chỉ
              </th>

              <th>
                Sản phẩm
              </th>

              <th
                onClick={() =>
                  handleSort(
                    "totalPrice"
                  )
                }
              >
                Tổng tiền ↕
              </th>

              <th>
                Trạng thái
              </th>

              <th
                onClick={() =>
                  handleSort(
                    "createdAt"
                  )
                }
              >
                Ngày đặt ↕
              </th>

            </tr>

          </thead>

          <tbody>

            {loading ? (

              <tr>
                <td colSpan="9">
                  Đang tải...
                </td>
              </tr>

            ) : filteredOrders.length ===
              0 ? (

              <tr>
                <td colSpan="9">
                  Không có dữ liệu
                </td>
              </tr>

            ) : (

              filteredOrders.map(
                (order) => {

                  const expanded =
                    expandedProducts.includes(
                      order._id
                    );

                  return (

                    <tr
                      key={order._id}
                      className="clickable-row"
                      onClick={() =>
                        navigate(
                          `/admin/orders/${order._id}`
                        )
                      }
                    >

                      <td>

                        <input
                          type="checkbox"
                          checked={selectedRows.includes(
                            order._id
                          )}
                          onClick={(e) =>
                            e.stopPropagation()
                          }
                          onChange={() =>
                            toggleCheckbox(
                              order._id
                            )
                          }
                        />

                      </td>

                      <td className="order-id">
                        #
                        {order._id.slice(
                          -7
                        )}
                      </td>

                      <td className="customer-name">
                        {
                          order.customerName
                        }
                      </td>

                      <td className="phone">
                        {order.phone}
                      </td>

                      <td
                        className="address"
                        title={
                          order.address
                        }
                      >
                        {
                          order.address
                        }
                      </td>

                      {/* PRODUCTS */}

                      <td>

                        {/* first product */}

                        <div className="product-name">

                          <div>

                            {
                              order.items?.[0]
                                ?.product
                                ?.name
                            }

                            {order.items?.[0]
                              ?.size && (

                              <span className="order-size">
                                {" "}
                                (
                                {
                                  order
                                    .items?.[0]
                                    ?.size
                                }
                                )
                              </span>

                            )}

                          </div>

                          <span>
                            x
                            {
                              order.items?.[0]
                                ?.quantity
                            }
                          </span>

                        </div>

                        {/* first product price */}

                        <div className="order-item-price">

                          {(
                            getItemPrice(
                              order
                                .items?.[0]
                            ) *
                            order
                              .items?.[0]
                              ?.quantity
                          ).toLocaleString(
                            "vi-VN"
                          )}
                          đ

                        </div>

                        {/* expanded */}

                        {expanded &&

                          order.items
                            .slice(1)
                            .map(
                              (
                                item
                              ) => (

                                <div
                                  key={
                                    item._id
                                  }
                                  className="extra-product-wrap"
                                >

                                  <div className="extra-product">

                                    <div>

                                      {
                                        item
                                          .product
                                          ?.name
                                      }

                                      {item.size && (

                                        <span className="order-size">
                                          {" "}
                                          (
                                          {
                                            item.size
                                          }
                                          )
                                        </span>

                                      )}

                                    </div>

                                    <span>
                                      x
                                      {
                                        item.quantity
                                      }
                                    </span>

                                  </div>

                                  <div className="order-item-price">

                                    {(
                                      getItemPrice(
                                        item
                                      ) *
                                      item.quantity
                                    ).toLocaleString(
                                      "vi-VN"
                                    )}
                                    đ

                                  </div>

                                </div>

                              )
                            )}

                        {/* expand btn */}

                        {order.items.length >
                          1 && (

                          <span
                            className="more-product-link"
                            onClick={(
                              e
                            ) => {

                              e.stopPropagation();

                              toggleProducts(
                                order._id
                              );

                            }}
                          >

                            {expanded

                              ? "Thu gọn"

                              : `+${
                                  order
                                    .items
                                    .length -
                                  1
                                } món khác`}

                          </span>

                        )}

                      </td>

                      {/* TOTAL */}

                      <td className="price">

                        {order.totalPrice.toLocaleString(
                          "vi-VN"
                        )}
                        đ

                      </td>

                      {/* STATUS */}

                      <td className="status">

                        <select
                          className={`status-select ${order.status}`}
                          value={
                            order.status
                          }
                          disabled={
                            order.status ===
                            "cancelled"
                          }
                          onClick={(e) =>
                            e.stopPropagation()
                          }
                          onChange={(e) =>
                            updateStatus(
                              order._id,
                              e.target
                                .value
                            )
                          }
                        >

                          {Object.entries(
                            STATUS
                          ).map(
                            ([
                              key,
                              value,
                            ]) => (

                              <option
                                key={
                                  key
                                }
                                value={
                                  key
                                }
                              >
                                {value}
                              </option>

                            )
                          )}

                        </select>

                      </td>

                      {/* DATE */}

                      <td className="date-cell">

                        <div>

                          {new Date(
                            order.createdAt
                          ).toLocaleDateString(
                            "vi-VN"
                          )}

                        </div>

                        <span>

                          {new Date(
                            order.createdAt
                          ).toLocaleTimeString(
                            "vi-VN",
                            {
                              hour:
                                "2-digit",
                              minute:
                                "2-digit",
                            }
                          )}

                        </span>

                      </td>

                    </tr>

                  );

                }
              )

            )}

          </tbody>

        </table>

      </div>

    </div>

  );

}
