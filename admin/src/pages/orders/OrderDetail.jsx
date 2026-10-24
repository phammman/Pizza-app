import { useCallback, useEffect, useState } from "react";

import { Link,useParams,} from "react-router-dom";

import api from "../../services/api";

import "../../style/orders.css";

import socket from "../../services/socket";
import OrderConsumptionPanel from "../inventory/OrderConsumptionPanel";
import { toast } from "react-toastify";    

const STATUS = {
  pending: "Chờ xác nhận",
  confirmed: "Đã xác nhận",
  shipping: "Đang giao",
  done: "Hoàn thành",
  cancelled: "Đã hủy",
};

const PAYMENT_STATUS = {
  pending: "Chưa thanh toán",
  paid: "Đã thanh toán",
  failed: "Thanh toán thất bại",
  refunded: "Đã hoàn tiền",
};

export default function OrderDetail() {

  const { id } = useParams();

  const [order, setOrder] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  // =========================
  // GET ITEM PRICE
  // =========================

  const getItemPrice = (item) => {

    // ưu tiên giá đã lưu khi đặt hàng
    if (
      item.price !== undefined &&
      item.price !== null
    ) {

      return item.price;

    }

    // fallback cho pizza có size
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
  // FETCH DETAIL
  // =========================

  const fetchOrder = useCallback(async () => {

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        const res =
          await api.get(
            `/orders/${id}`,
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

        setOrder(
          res.data.data
        );

      } catch (error) {

        console.log(error);

      } finally {

        setLoading(false);

      }

  }, [id]);

    useEffect(() => {
      fetchOrder();

      const handleOrdersChanged = ({ type } = {}) => {
        fetchOrder();
        if (type === "cancelled") {
          toast.warning("Có đơn hàng vừa bị hủy");
        }
      };
      const handleReconnect = () => fetchOrder();

      socket.on("orders:changed", handleOrdersChanged);
      window.addEventListener("realtime:resync", handleReconnect);

      return () => {
        socket.off("orders:changed", handleOrdersChanged);
        window.removeEventListener("realtime:resync", handleReconnect);
      };
    }, [fetchOrder, id]);

  // =========================
  // UPDATE STATUS
  // =========================

  const updateStatus = async (status) => {
    try {
      const token = localStorage.getItem("token");
      const res = await api.put(
        `/orders/${id}/status`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setOrder((prev) => ({ ...prev, status }));
      toast.success("Cập nhật trạng thái thành công"); 
      // cảnh báo định mức (vd món chưa có định mức nguyên liệu)
      if (res.data.warning) toast.warning(res.data.warning);
    } catch (error) {
      console.log(error);
      // hiện đúng lý do từ server (vd: không đủ nguyên liệu)
      toast.error(error.response?.data?.message || "Cập nhật thất bại");
    }
  };


  

  if (loading) {

    return (
      <div className="loading-box">
        Đang tải...
      </div>
    );

  }

  if (!order) {

    return (
      <div className="loading-box">
        Không tìm thấy đơn hàng
      </div>
    );

  }

  return (

    <div className="order-detail-page">

      <div className="detail-header">

        <div className="detail-title">

          <Link
            className="come-back"
            to="/orders"
          >
            &larr;
          </Link>

          <div>

            <h2>
              Chi tiết đơn hàng
            </h2>

            <p>
              Đơn hàng #
              {order._id.slice(-10)}
            </p>

          </div>

        </div>

      </div>

      <div className="detail-layout">

        {/* LEFT */}

        <div className="detail-left">

          {/* CUSTOMER */}

          <div className="detail-card">

            <div className="card-title">
              Thông tin khách hàng
            </div>

            <div className="info-grid">

              <div>

                <span>
                  Khách hàng
                </span>

                <strong>
                  {
                    order.customerName
                  }
                </strong>

              </div>

              <div>

                <span>
                  Số điện thoại
                </span>

                <strong>
                  {order.phone}
                </strong>

              </div>

              <div>

                <span>
                  Địa chỉ
                </span>

                <strong>
                  {
                    order.address
                  }
                </strong>

              </div>

              <div>

                <span>
                  Ghi chú
                </span>

                <strong>

                  {order.note ||
                    "Không có"}

                </strong>

              </div>

            </div>

          </div>

          {/* PRODUCTS */}

          <div className="detail-card">

            <div className="card-title">
              Danh sách sản phẩm
            </div>

            <table className="products-table">

              <thead>

                <tr>

                  <th>
                    Sản phẩm
                  </th>

                  <th>
                    SL
                  </th>

                  <th>
                    Đơn giá
                  </th>

                  <th>
                    Thành tiền
                  </th>

                </tr>

              </thead>

              <tbody>

                {order.items.map(
                  (item) => {

                    const itemPrice =
                      getItemPrice(
                        item
                      );

                    return (

                      <tr
                        key={item._id}
                      >

                        <td>

                          <div className="product-cell">

                            <img
                              src={
                                item
                                  .product
                                  ?.image
                              }
                              alt=""
                            />

                            <div>

                              <h4>

                                {
                                  item
                                    .product
                                    ?.name
                                }

                              </h4>

                              {item.size && (

                                <p className="order-size-detail">

                                  Size:
                                  {" "}
                                  {item.size}

                                </p>

                              )}

                            </div>

                          </div>

                        </td>

                        <td>

                          {
                            item.quantity
                          }

                        </td>

                        {/* PRICE */}

                        <td>

                          {itemPrice.toLocaleString(
                            "vi-VN"
                          )}đ

                        </td>

                        {/* TOTAL */}

                        <td className="price">

                          {(
                            item.quantity *
                            itemPrice
                          ).toLocaleString(
                            "vi-VN"
                          )}đ

                        </td>

                      </tr>

                    );

                  }
                )}

              </tbody>

            </table>

          </div>

        </div>

        {/* RIGHT */}

        <div className="detail-right">

          <div className="detail-card">

            <div className="card-title">
              Thanh toán
            </div>

            <div className="summary-row">

              <span>
                Phương thức
              </span>

              <strong>

                {order.paymentMethod ===
                "cod"

                  ? "COD"

                  : "MoMo"}

              </strong>

            </div>

            <div className="summary-row">

              <span>
                Trạng thái thanh toán
              </span>

              <strong
                className={`payment-status ${order.paymentStatus || "pending"}`}
              >
                {PAYMENT_STATUS[order.paymentStatus] || "Chưa thanh toán"}
              </strong>

            </div>

            <div className="summary-row">

              <span>
                Trạng thái
              </span>

              <select
                className={`status-select ${order.status}`}

                value={
                  order.status
                }

                disabled={
                  order.status ===
                  "cancelled"
                }

                onChange={(e) =>
                  updateStatus(
                    e.target.value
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
                      key={key}
                      value={key}
                    >
                      {value}
                    </option>

                  )
                )}

              </select>

            </div>

            <div className="summary-row">

              <span>
                Ngày đặt
              </span>

              <strong>

                {new Date(
                  order.createdAt
                ).toLocaleString(
                  "vi-VN"
                )}

              </strong>

            </div>

            <div className="summary-total">

              <span>
                Tổng thanh toán
              </span>

              <h2>

                {order.totalPrice.toLocaleString(
                  "vi-VN"
                )}đ

              </h2>

            </div>

          </div>

          <OrderConsumptionPanel orderId={id} orderStatus={order.status} />

        </div>

      </div>

    </div>

  );

}