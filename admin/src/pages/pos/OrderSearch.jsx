import React, { useEffect, useState } from "react";
import '../../style/pos.css';
import { FaCreditCard, FaSearch, FaUser } from "react-icons/fa";
import api from "../../services/api";
import socket from "../../services/socket";

function OrderSearch() {
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchPosOrders = async () => {
      try {
        const response = await api.get("/orders/pos-orders");
        setOrders(response.data?.data || []);
      } catch (requestError) {
        console.error("Không thể tải đơn POS:", requestError);
        setError(requestError.response?.data?.message || "Không thể tải đơn hàng POS");
      } finally {
        setLoading(false);
      }
    };

    fetchPosOrders();
    socket.on("orders:changed", fetchPosOrders);
    window.addEventListener("realtime:resync", fetchPosOrders);

    return () => {
      socket.off("orders:changed", fetchPosOrders);
      window.removeEventListener("realtime:resync", fetchPosOrders);
    };
  }, []);

  const filteredOrders = orders.filter(order =>
    order._id.toLowerCase().includes(search.toLowerCase()) ||
    (order.customerName || "").toLowerCase().includes(search.toLowerCase()) ||
    (order.phone || "").includes(search)
  );

  const formatDate = (date) => new Date(date).toLocaleString("vi-VN");
  const formatCurrency = (value) => (value || 0).toLocaleString("vi-VN");
  const getPaymentMethodLabel = (method) => (
    method === "momo" ? "MoMo" : "Tiền mặt"
  );
  const handlePrintOrder = () => {
    if (!selectedOrder) return;
    window.print();
  };

  const getProductImage = (item) => {
    const image = item.image || item.product?.image;
    if (!image) return "";
    if (/^(https?:|data:|blob:)/i.test(image)) return image;
    return `http://localhost:5000/${image.replace(/^\//, "")}`;
  };

  return (
    <div className="order-search-container">
      {/* ==================== BÊN TRÁI ==================== */}
      <div className="cash-book-sidebar">
        <div className="cash-book__filter">
          <div className="cash-book__input">
            <FaSearch />
            <input
              type="text"
              placeholder="Tìm kiếm đơn hàng (tên, khách hàng, mã...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="cash-book__row">
            <input type="date" />
            <span>→</span>
            <input type="date" />
            <select>
              <option>Chọn kênh</option>
              <option>POS</option>
              <option>Online</option>
            </select>
          </div>
        </div>

        <div className="cash-book-voucher-list">
          {loading ? (
            <div className="cash-book-empty-main">Đang tải đơn hàng...</div>
          ) : error ? (
            <div className="cash-book-empty-main">{error}</div>
          ) : filteredOrders.map((order) => (
            <div
              key={order._id}
              onClick={() => setSelectedOrder(order)}
              className={`cash-book-voucher-item ${
                selectedOrder?._id === order._id ? 'cash-book-voucher-active' : ''
              }`}
            >
              <div className="cash-book-voucher-header">
                <div className="cash-book-voucher-id">#{order._id.slice(-10)}</div>
                <div className="cash-book-voucher-date">{formatDate(order.createdAt)}</div>
              </div>
              <div className="cash-book-voucher-amount">
                {formatCurrency(order.totalPrice)}đ
              </div>
            </div>
          ))}
        </div>

        <div className="cash-book-footer">
          <div className="cash-book-pagination">
            Tổng {filteredOrders.length} đơn POS
            <div className="cash-book-page-number">1</div>
          </div>
        </div>
      </div>

      {/* ==================== BÊN PHẢI - CHI TIẾT ĐƠN HÀNG (Theo ảnh) ==================== */}
      <div className="cash-book-main">
        {selectedOrder ? (
          <div className="order-detail-card">
            {/* Header */}
            <div className="order-detail-header">
              <div>
                <div className="order-detail-id">#{selectedOrder._id.slice(-10)}</div>
                <div className="order-detail-time">{formatDate(selectedOrder.createdAt)}</div>
              </div>

              <div className="order-detail-actions">
                <button className="refund-btn">Hoàn trả</button>
                <button type="button" className="print-btn" onClick={handlePrintOrder}>
                  In hóa đơn
                </button>
              </div>
            </div>

            {/* Thông tin tạo & phụ trách */}
            <div className="order-info-section">
              <div className="info-row">
                <span aria-hidden="true"><FaUser /></span>
                <p>Khách hàng: {selectedOrder.customerName || "Khách tại quầy"}</p>
              </div>
              <div className="info-row">
                <span aria-hidden="true"><FaCreditCard /></span>
                <p>Phương thức: {getPaymentMethodLabel(selectedOrder.paymentMethod)}</p>
              </div>
            </div>

            {/* Sản phẩm */}
            <div className="products-section">
              <h3>Sản phẩm</h3>
              {selectedOrder.items.map((item, index) => (
                <div key={index} className="product-row">
                  {getProductImage(item) ? (
                    <img
                      className="product-image"
                      src={getProductImage(item)}
                      alt={item.name || item.product?.name || "Sản phẩm"}
                    />
                  ) : (
                    <div className="product-image-placeholder" />
                  )}
                  <div className="product-name">{item.name || item.product?.name}</div>
                  <div className="product-qty">{item.quantity}x</div>
                  <div className="product-unit-price">{formatCurrency(item.price)}đ</div>
                  <div className="product-total">{formatCurrency(item.price * item.quantity)}đ</div>
                </div>
              ))}
            </div>

            {/* Tổng kết */}
            <div className="summary-section">
              <div className="summary-row">
                <span>Tổng tiền hàng ({selectedOrder.items.length} sản phẩm)</span>
                <span>{formatCurrency(selectedOrder.totalPrice)}đ</span>
              </div>
              <div className="summary-row">
                <span>Giảm giá</span>
                <span>0đ</span>
              </div>
              <div className="summary-row">
                <span>VAT</span>
                <span>0đ</span>
              </div>

              <div className="summary-divider"></div>

              <div className="final-summary">
                <div className="final-left">
                  <strong>Khách phải trả</strong>
                  <div className="final-amount">{formatCurrency(selectedOrder.totalPrice)}đ</div>
                </div>
                <div className="final-right">
                  <strong>Còn nợ</strong>
                  <div className="final-debt">0đ</div>
                </div>
              </div>

              <section className="order-search-print-receipt" aria-label="Hóa đơn in">
                <header className="receipt-header">
                  <h1>PIZZA POS</h1>
                  <p>HÓA ĐƠN BÁN HÀNG</p>
                  <strong>Mã đơn: #{selectedOrder._id}</strong>
                  <span>{formatDate(selectedOrder.createdAt)}</span>
                </header>

                <div className="receipt-customer">
                  <span>Khách hàng: {selectedOrder.customerName || "Khách tại quầy"}</span>
                  {selectedOrder.phone && <span>Số điện thoại: {selectedOrder.phone}</span>}
                  <span>Thanh toán: {getPaymentMethodLabel(selectedOrder.paymentMethod)}</span>
                </div>

                <table className="receipt-items">
                  <thead>
                    <tr>
                      <th>Sản phẩm</th>
                      <th>SL</th>
                      <th>Đơn giá</th>
                      <th>Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items.map((item, index) => (
                      <tr key={item._id || index}>
                        <td>
                          {item.name || item.product?.name || "Sản phẩm"}
                          {item.size && <small>Size {item.size}</small>}
                        </td>
                        <td>{item.quantity}</td>
                        <td>{formatCurrency(item.price)}đ</td>
                        <td>{formatCurrency(item.price * item.quantity)}đ</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="receipt-total">
                  <strong>TỔNG THANH TOÁN</strong>
                  <strong>{formatCurrency(selectedOrder.totalPrice)}đ</strong>
                </div>
                <footer className="receipt-footer">Cảm ơn quý khách và hẹn gặp lại!</footer>
              </section>
            </div>
          </div>
        ) : (
          <div className="cash-book-empty-main">
            Chọn một đơn hàng từ bên trái để xem chi tiết
          </div>
        )}
      </div>
    </div>
  );
}

export default OrderSearch;