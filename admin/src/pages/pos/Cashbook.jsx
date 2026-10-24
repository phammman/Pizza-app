// CashBook.jsx
import React, { useEffect, useMemo, useState } from 'react';
import '../../style/pos.css';
import { FaSearch, FaUpload } from "react-icons/fa";
import api from "../../services/api";
import socket from "../../services/socket";

const CashBook = () => {
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPosOrders = async () => {
      try {
        const response = await api.get('/orders/pos-orders');
        setOrders(response.data?.data || []);
      } catch (requestError) {
        console.error('Không thể tải sổ quỹ POS:', requestError);
        setError(requestError.response?.data?.message || 'Không thể tải dữ liệu sổ quỹ');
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

  const filteredOrders = useMemo(() => orders.filter((order) => {
    const keyword = search.trim().toLowerCase();
    const orderDate = new Date(order.createdAt);
    const dateValue = orderDate.toISOString().slice(0, 10);

    const matchesSearch = !keyword || [
      order._id,
      order.customerName,
      order.phone,
    ].some((value) => String(value || '').toLowerCase().includes(keyword));

    return matchesSearch &&
      (!fromDate || dateValue >= fromDate) &&
      (!toDate || dateValue <= toDate);
  }), [orders, search, fromDate, toDate]);

  // Dùng đúng toàn bộ danh sách đơn POS như trang Tra cứu đơn hàng.
  const vouchers = filteredOrders;

  const openingBalance = 0;
  const salesIncome = vouchers.reduce((sum, order) => sum + (order.totalPrice || 0), 0);
  const otherIncome = 0;
  const cashExpenses = 0;
  const refunds = 0;
  const deposits = 0;
  const withdrawals = 0;
  const closingBalance = openingBalance + salesIncome + otherIncome + deposits - cashExpenses - refunds - withdrawals;

  const formatCurrency = (amount) => {
    return amount.toLocaleString('vi-VN') + 'đ';
  };

  const handleSelectVoucher = (voucher) => {
    setSelectedVoucher(voucher);
  };

  const formatDate = (date) => new Date(date).toLocaleString('vi-VN');

  return (
    <div className="cash-book-container">
      {/* ==================== SIDEBAR ==================== */}
      <div className="cash-book-sidebar">
        {/* Filter */}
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
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            <span>→</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            <span className="cash-book-channel-label">POS</span>
          </div>
        </div>

        {/* Tổng hợp sổ quỹ theo dữ liệu POS */}
        <div className="cash-book-summary">
          {[
            ['Số dư đầu kỳ', openingBalance],
            ['Thu từ bán hàng', salesIncome],
            ['Thu khác', otherIncome],
            ['Chi tiền', cashExpenses],
            ['Hoàn tiền', refunds],
            ['Nộp tiền vào quỹ', deposits],
            ['Rút tiền khỏi quỹ', withdrawals],
            ['Số dư cuối kỳ', closingBalance],
          ].map(([label, amount]) => (
            <div
              key={label}
              className={`cash-book-summary-row ${label === 'Số dư cuối kỳ' ? 'cash-book-summary-total' : ''}`}
            >
              <span>{label}</span>
              <strong>{formatCurrency(amount)}</strong>
            </div>
          ))}
        </div>

        {/* Voucher List */}
        <div className="cash-book-voucher-list">
          {loading ? (
            <div className="cash-book-empty-list">Đang tải dữ liệu...</div>
          ) : error ? (
            <div className="cash-book-empty-list">{error}</div>
          ) : vouchers.length === 0 ? (
            <div className="cash-book-empty-list">Chưa có đơn POS nào</div>
          ) : (
            vouchers.map((voucher) => (
              <div
                key={voucher._id}
                onClick={() => handleSelectVoucher(voucher)}
                className={`cash-book-voucher-item ${
                  selectedVoucher?._id === voucher._id ? 'cash-book-voucher-active' : ''
                }`}
              >
                <div className="cash-book-voucher-header">
                  <div className="cash-book-voucher-id">#{voucher._id.slice(-10)}</div>
                  <div className="cash-book-voucher-date">{formatDate(voucher.createdAt)}</div>
                </div>
                <div className="cash-book-voucher-amount">
                  {formatCurrency(voucher.totalPrice)}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="cash-book-footer">
          <button className="cash-book-create-btn">• Tạo phiếu</button>
          <div className="cash-book-pagination">
            Tổng {vouchers.length} giao dịch POS
            <div className="cash-book-page-number">{vouchers.length ? 1 : 0}</div>
          </div>
        </div>
      </div>

      {/* ==================== MAIN CONTENT ==================== */}
      <div className="cash-book-main">
        {selectedVoucher ? (
          <div className="cash-book-detail-wrapper">
            <div className="cash-book-detail-card">
              <div className="cash-book-detail-header">
                <div>
                  <div className="cash-book-detail-id">#{selectedVoucher._id.slice(-10)}</div>
                  <span className="cash-book-type-badge">Đơn POS</span>
                </div>
              </div>

              <div className="cash-book-detail-info">
                <div className="cash-book-info-grid">
                  <div>
                    <div className="cash-book-label">Chi nhánh nhận</div>
                    <div className="cash-book-value">📍 Cửa hàng chính</div>
                  </div>
                  <div>
                    <div className="cash-book-label">Ngày nhận tiền</div>
                    <div className="cash-book-value">{formatDate(selectedVoucher.createdAt)}</div>
                  </div>
                </div>

                <div>
                  <div className="cash-book-label">Lý do</div>
                  <div className="cash-book-value">Bán hàng tại máy POS</div>
                </div>

                {/* Thông tin chung */}
                <div className="cash-book-section">
                  <div className="cash-book-section-title">THÔNG TIN CHUNG</div>

                  <div className="cash-book-supplier-row">
                    <div className="cash-book-supplier-info">
                      <div className="cash-book-avatar">👤</div>
                      <div>
                        <div className="cash-book-supplier-name">{selectedVoucher.customerName || 'Khách tại quầy'}</div>
                          <div className="cash-book-supplier-id">{selectedVoucher.phone || 'Không có số điện thoại'}</div>
                      </div>
                    </div>
                    <div className="cash-book-amount-right">
                      <div className="cash-book-big-amount">
                        {formatCurrency(selectedVoucher.totalPrice)}
                      </div>
                      <div className="cash-book-currency-label">Thanh toán MoMo</div>
                    </div>
                  </div>

                  <div className="cash-book-description">
                    <div className="cash-book-label">Trạng thái thanh toán</div>
                    <div className="cash-book-value">
                      {selectedVoucher.paymentStatus === 'paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}
                    </div>
                  </div>
                </div>

                {/* Ảnh chứng từ + Upload */}
                <div className="cash-book-section">
                  <div className="cash-book-section-title">ẢNH CHỨNG TỪ</div>
                  <div className="cash-book-upload-area">
                    <FaUpload className="upload-icon" />
                    <p>Click hoặc kéo thả ảnh chứng từ vào đây</p>
                    <input type="file" accept="image/*" className="hidden-upload" />
                  </div>
                  {/* <div className="cash-book-image-placeholder">
                    Chưa có ảnh chứng từ
                  </div> */}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="cash-book-empty-main">
            Chọn một phiếu từ bên trái để xem chi tiết
          </div>
        )}
      </div>
    </div>
  );
};

export default CashBook;