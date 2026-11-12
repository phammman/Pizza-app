import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../services/api";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";
import { getProductPriceInfo } from "../untils/promotion";

import { toast } from "react-toastify";
import DeliveryAddressForm from "../components/DeliveryAddressForm";
import "../style/MyOrdersAddress.css";


import {
  FaClock,
  FaCheckCircle,
  FaTruck,
  FaBoxOpen,
  FaTimesCircle,
  FaChevronDown,
  FaEdit,
  FaTrash,
  FaMapMarkerAlt,
  FaPhone,
  FaUser,
  FaMoneyBillWave,
  FaStickyNote,
  FaBox,
  FaCalendarAlt,
  FaCreditCard,
  FaEye,
  FaUndo,
  FaTimes,
  FaReceipt,
} from "react-icons/fa";

// =========================
// STATUS CONFIG
// =========================
const STATUS_CONFIG = {

  pending: {
    text: "Chờ xác nhận",
    color: "#f59e0b",
    bg: "#fef3c7",
    icon: <FaClock />,
  },

  confirmed: {
    text: "Đã xác nhận",
    color: "#3b82f6",
    bg: "#dbeafe",
    icon: <FaCheckCircle />,
  },

  shipping: {
    text: "Đang giao",
    color: "#8b5cf6",
    bg: "#ede9fe",
    icon: <FaTruck />,
  },

  done: {
    text: "Hoàn thành",
    color: "#10b981",
    bg: "#d1fae5",
    icon: <FaBoxOpen />,
  },

  cancelled: {
    text: "Đã hủy",
    color: "#ef4444",
    bg: "#fee2e2",
    icon: <FaTimesCircle />,
  },

};

// =========================
// TABS
// =========================
const tabs = [

  {
    key: "all",
    label: "Tất cả",
  },

  {
    key: "pending",
    label: "Chờ xác nhận",
  },

  {
    key: "confirmed",
    label: "Đã xác nhận",
  },

  {
    key: "shipping",
    label: "Đang giao",
  },

  {
    key: "done",
    label: "Hoàn thành",
  },

  {
    key: "cancelled",
    label: "Đã hủy",
  },

];

// =========================
// CANCEL MODAL
// =========================
function CancelModal({
  order,
  onConfirm,
  onClose,
  isSubmitting,
}) {

  const [selectedReason, setSelectedReason] =
    useState("");
  const [otherReason, setOtherReason] =
    useState("");

  const reason = selectedReason === "Lý do khác"
    ? otherReason.trim()
    : selectedReason;

  return (
    <div
      className="mo-overlay mo-cancel-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="mo-modal mo-cancel-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mo-cancel-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="mo-cancel-header">
          <span className="mo-cancel-icon"><FaTimesCircle aria-hidden="true" /></span>
          <div>
            <h2 id="mo-cancel-title">Hủy đơn hàng</h2>
            <p>Đơn hàng #{order._id.slice(-6)}</p>
          </div>
          <button
            className="mo-edit-close"
            type="button"
            aria-label="Đóng cửa sổ hủy đơn"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <form
          className="mo-cancel-form"
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(reason);
          }}
        >
          <p className="mo-cancel-prompt">Vui lòng chọn lý do hủy đơn hàng</p>
          <div className="mo-cancel-reasons">
            {[
              "Tôi muốn thay đổi địa chỉ giao hàng",
              "Tôi muốn thay đổi sản phẩm",
              "Tôi tìm được giá tốt hơn",
              "Tôi đặt nhầm sản phẩm",
              "Lý do khác",
            ].map((option) => (
              <label
                key={option}
                className={`mo-cancel-reason${selectedReason === option ? " selected" : ""}`}
              >
                <input
                  type="radio"
                  name="cancelReason"
                  value={option}
                  checked={selectedReason === option}
                  onChange={() => setSelectedReason(option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>

          {selectedReason === "Lý do khác" && (
            <textarea
              className="mo-cancel-other"
              value={otherReason}
              onChange={(event) => setOtherReason(event.target.value)}
              placeholder="Nhập lý do hủy đơn..."
              aria-label="Lý do hủy đơn khác"
              required
            />
          )}

          <footer className="mo-cancel-actions">
            <button className="mo-cancel-back" type="button" onClick={onClose} disabled={isSubmitting}>
              Quay lại
            </button>
            <button className="mo-cancel-submit" type="submit" disabled={!reason || isSubmitting}>
              <FaTrash aria-hidden="true" />
              {isSubmitting ? "Đang hủy..." : "Xác nhận hủy"}
            </button>
          </footer>
        </form>
      </section>

    </div>
  );

}

// =========================
// EDIT MODAL
// =========================
function EditModal({
  order,
  onClose,
  onSave,
}) {

  const [form, setForm] =
    useState({

      customerName:
        order.customerName || "",

      phone:
        order.phone || "",

      note:
        order.note || "",

    });

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [deliveryAddressId, setDeliveryAddressId] = useState(order.deliveryAddressId || "");
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    let active = true;
    api.get("/addresses")
      .then((response) => {
        if (!active) return;
        const addresses = response.data.data || [];
        setSavedAddresses(addresses);
        if (order.deliveryAddressId) {
          const savedAddress = addresses.find((address) =>
            address._id === String(order.deliveryAddressId) && address.isVietnamVerified !== false
          );
          setDeliveryAddressId(savedAddress?._id || "");
        } else {
          const currentAddress = addresses.find((address) =>
            address.isVietnamVerified !== false &&
            [address.address, address.details].filter(Boolean).join(", ") === order.address
          );
          if (currentAddress) setDeliveryAddressId(currentAddress._id);
        }
      })
      .catch(() => {
        if (active) toast.error("Không tải được sổ địa chỉ");
      });
    return () => { active = false; };
  }, [order]);

  const selectedDeliveryAddress = savedAddresses.find(
    (address) => address._id === deliveryAddressId && address.isVietnamVerified !== false
  );

  const saveAddress = async (addressData) => {
    setSavingAddress(true);
    try {
      const response = await api.post("/addresses", addressData);
      const savedAddress = response.data.data;
      const addressesResponse = await api.get("/addresses");
      setSavedAddresses(addressesResponse.data.data || []);
      setDeliveryAddressId(savedAddress._id);
      setAddressDialogOpen(false);
      toast.success("Đã lưu địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu địa chỉ");
    } finally {
      setSavingAddress(false);
    }
  };

  const handleChange = (e) => {

    setForm({
      ...form,
      [e.target.name]:
        e.target.value,
    });

  };

  return (

    <div className="mo-overlay mo-edit-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        className="mo-modal mo-edit-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mo-edit-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="mo-edit-header">
          <span className="mo-edit-icon"><FaEdit aria-hidden="true" /></span>
          <div>
            <h2 id="mo-edit-title">Sửa đơn hàng</h2>
            <p>Cập nhật thông tin nhận hàng cho đơn #{order._id.slice(-6)}</p>
          </div>
          <button
            className="mo-edit-close"
            type="button"
            aria-label="Đóng cửa sổ sửa đơn"
            onClick={onClose}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <form
          className="mo-edit-form"
          onSubmit={(event) => {
            event.preventDefault();
            onSave({ ...form, ...(deliveryAddressId ? { deliveryAddressId } : {}) });
          }}
        >
          <div className="mo-edit-fields">
            <div className="mo-form-group">
              <label className="mo-label" htmlFor="edit-order-customer-name">Họ và tên</label>
              <input
                id="edit-order-customer-name"
                type="text"
                name="customerName"
                value={form.customerName}
                onChange={handleChange}
                className="mo-input"
                autoComplete="name"
              />
            </div>

            <div className="mo-form-group">
              <label className="mo-label" htmlFor="edit-order-phone">Số điện thoại</label>
              <input
                id="edit-order-phone"
                type="tel"
                name="phone"
                value={form.phone}
                onChange={handleChange}
                className="mo-input"
                autoComplete="tel"
              />
            </div>

            <div className="mo-form-group mo-edit-full-width">
              <label className="mo-label" htmlFor="edit-order-address">Địa chỉ giao hàng</label>
              <div className="mo-edit-address-row">
                <select
                  id="edit-order-address"
                  value={deliveryAddressId}
                  onChange={(event) => setDeliveryAddressId(event.target.value)}
                  className="mo-input"
                >
                  <option value="">Giữ nguyên địa chỉ hiện tại</option>
                  {savedAddresses.map((address) => (
                    <option key={address._id} value={address._id} disabled={address.isVietnamVerified === false}>
                      {address.label} · {address.address}{address.isVietnamVerified === false ? " · Không hợp lệ tại Việt Nam" : ""}
                    </option>
                  ))}
                </select>
                <button
                  className="mo-edit-add-address"
                  type="button"
                  onClick={() => setAddressDialogOpen(true)}
                >
                  <FaMapMarkerAlt /> Thêm
                </button>
              </div>
              {selectedDeliveryAddress && (
                <small className="mo-edit-address-summary">
                  {selectedDeliveryAddress.recipientName} · {selectedDeliveryAddress.phone} · {selectedDeliveryAddress.details}
                </small>
              )}
            </div>

            <div className="mo-form-group mo-edit-full-width">
              <label className="mo-label" htmlFor="edit-order-note">Ghi chú</label>
              <textarea
                id="edit-order-note"
                name="note"
                value={form.note}
                onChange={handleChange}
                className="mo-textarea"
                rows={2}
                placeholder="Thêm lưu ý cho đơn hàng (nếu có)"
              />
            </div>
          </div>

          <footer className="mo-edit-actions">
            <button className="mo-edit-cancel" type="button" onClick={onClose}>
              Hủy
            </button>
            <button className="mo-edit-submit" type="submit">
              <FaEdit aria-hidden="true" />
              Lưu thay đổi
            </button>
          </footer>
        </form>
      </section>
      {addressDialogOpen && (
        <DeliveryAddressForm
          saving={savingAddress}
          onCancel={() => setAddressDialogOpen(false)}
          onSave={saveAddress}
        />
      )}
    </div>

  );

}

function OrderDetailsModal({
  order,
  onClose,
  onEdit,
  onCancel,
  onRebuy,
  getItemPrice,
}) {
  const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
  const itemSubtotal = order.items.reduce((sum, item) => {
    const itemPrice = item.price ?? getItemPrice(item);
    return sum + itemPrice * item.quantity;
  }, 0);
  const totalPrice = order.totalPrice ?? itemSubtotal;
  const paymentStatusLabels = {
    pending: "Chưa thanh toán",
    paid: "Đã thanh toán",
    failed: "Thanh toán thất bại",
    refunded: "Đã hoàn tiền",
  };
  const formatCurrency = (amount) => `${Number(amount || 0).toLocaleString("vi-VN")}đ`;

  return (
    <div
      className="mo-detail-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="mo-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mo-detail-title"
      >
        <header className="mo-detail-header">
          <span className="mo-detail-header-icon">
            <FaReceipt aria-hidden="true" />
          </span>
          <div className="mo-detail-title">
            <h2 id="mo-detail-title">Chi tiết đơn hàng</h2>
            <p>Mã đơn: #{order._id.slice(-6)}</p>
          </div>
          <span
            className="mo-status mo-detail-status"
            style={{ background: status.bg, color: status.color }}
          >
            {status.icon}
            {status.text}
          </span>
          <button
            className="mo-detail-close"
            type="button"
            aria-label="Đóng chi tiết đơn hàng"
            onClick={onClose}
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <div className="mo-detail-body">
          <div className="mo-detail-layout">
          <div className="mo-detail-main-column">
            <div className="mo-detail-meta">
              <div className="mo-detail-meta-item">
                <FaCalendarAlt aria-hidden="true" />
                <div>
                  <span>Đặt lúc</span>
                  <strong>
                    {order.createdAt
                      ? new Date(order.createdAt).toLocaleString("vi-VN", {
                          day: "2-digit",
                          month: "2-digit",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Chưa cập nhật"}
                  </strong>
                </div>
              </div>
              <div className="mo-detail-meta-item">
                <FaCreditCard aria-hidden="true" />
                <div>
                  <span>Thanh toán</span>
                  <strong>
                    {order.paymentMethod === "cod" ? "Thanh toán khi nhận hàng (COD)" : "Thanh toán qua MoMo"}
                  </strong>
                </div>
              </div>
              <div className="mo-detail-meta-item">
                <FaReceipt aria-hidden="true" />
                <div>
                  <span>Trạng thái thanh toán</span>
                  <strong>{paymentStatusLabels[order.paymentStatus] || "Chưa cập nhật"}</strong>
                </div>
              </div>
            </div>

            <section className="mo-detail-panel">
              <h3><FaBoxOpen aria-hidden="true" /> Danh sách món</h3>
              <div className="mo-detail-items">
                {order.items.map((item, index) => {
                  const name = item.name || item.product?.name || "Sản phẩm đã xóa";
                  const image = item.image || item.product?.image;
                  const price = item.price ?? getItemPrice(item);

                  return (
                    <div className="mo-detail-item" key={item._id || `${order._id}-${index}`}>
                      {image ? <img src={image} alt={name} /> : <span className="mo-detail-item-placeholder"><FaBoxOpen /></span>}
                      <div className="mo-detail-item-info">
                        <strong>{name}</strong>
                        {item.size && <span>Size: {item.size}</span>}
                        <span>x{item.quantity}</span>
                      </div>
                      <strong className="mo-detail-item-price">{formatCurrency(price * item.quantity)}</strong>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="mo-detail-total-panel">
              <h3><FaReceipt aria-hidden="true" /> Tổng tiền</h3>
              <div className="mo-detail-total-row">
                <span>Tạm tính</span>
                <strong>{formatCurrency(itemSubtotal)}</strong>
              </div>
              {order.deliveryAddressSnapshot?.latitude !== null &&
                order.deliveryAddressSnapshot?.latitude !== undefined && (
                  <>
                    <div className="mo-detail-total-row">
                      <span>Phí giao hàng</span>
                      <strong>{formatCurrency(order.deliveryFee)}</strong>
                    </div>
                    <div className="mo-detail-total-row">
                      <span>Khoảng cách đường bộ</span>
                      <strong>{order.deliveryDistanceKm} km</strong>
                    </div>
                  </>
                )}
              <div className="mo-detail-total-final">
                <span>Thành tiền</span>
                <strong>{formatCurrency(totalPrice)}</strong>
              </div>
            </section>
          </div>

          <aside className="mo-detail-side-column">
            <section className="mo-detail-panel mo-recipient-panel">
              <h3><FaUser aria-hidden="true" /> Thông tin người nhận</h3>
              <div className="mo-recipient-row"><FaUser aria-hidden="true" /><span>{order.customerName || "Chưa cập nhật"}</span></div>
              <div className="mo-recipient-row"><FaPhone aria-hidden="true" /><span>{order.phone || "Chưa cập nhật"}</span></div>
              <div className="mo-recipient-row"><FaMapMarkerAlt aria-hidden="true" /><span>{order.address || "Chưa cập nhật"}</span></div>
            </section>

            <section className="mo-detail-panel mo-note-panel">
              <h3><FaStickyNote aria-hidden="true" /> Ghi chú đơn hàng</h3>
              <p>{order.note || "Không có ghi chú"}</p>
            </section>

            <div className="mo-detail-actions">
              {order.status === "pending" && (
                <>
                  <button className="mo-action-btn edit-btn" type="button" onClick={onEdit}>
                    <FaEdit aria-hidden="true" /> Sửa đơn
                  </button>
                  <button className="mo-action-btn delete-btn" type="button" onClick={onCancel}>
                    <FaTrash aria-hidden="true" /> Hủy đơn
                  </button>
                </>
              )}
              {(order.status === "done" || order.status === "cancelled") && (
                <button className="mo-action-btn rebuy-btn" type="button" onClick={onRebuy}>
                  <FaUndo aria-hidden="true" /> Mua lại
                </button>
              )}
            </div>
          </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

// =========================
// MAIN COMPONENT
// =========================
export default function MyOrders() {

  const navigate =
    useNavigate();

  const [orders, setOrders] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [expandedId, setExpandedId] =
    useState(null);

  const [cancelTarget, setCancelTarget] =
    useState(null);

  const [cancelSubmitting, setCancelSubmitting] =
    useState(false);

  const [editTarget, setEditTarget] =
    useState(null);

  const [activeTab, setActiveTab] =
    useState("all");

  // =========================
  // GET ITEM PRICE
  // =========================
  const getItemPrice = (
    item
  ) => {

    if (item.price !== undefined && item.price !== null) {
      return Number(item.price) || 0;
    }

    let basePrice = item.product?.price || 0;
    if (
      item.size &&
      item.product?.sizes?.length > 0
    ) {

      const matchedSize =
        item.product.sizes.find(
          (s) =>
            s.size === item.size
        );

      if (matchedSize) {
          basePrice = matchedSize.price;
      }

    }

      return getProductPriceInfo(item.product, basePrice).finalPrice;

  };

  // =========================
  // FETCH ORDERS
  // =========================
  const fetchOrders =
    async () => {

      try {

        setLoading(true);

        const token =
          localStorage.getItem(
            "token"
          );

        const res =
          await api.get(
            "/orders/my-orders",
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

      } catch (err) {

        console.error(err);

      } finally {

        setLoading(false);

      }

    };

  useRealtimeRefresh(fetchOrders, [
    "order_status_updated",
    "order_info_updated",
  ]);

  useEffect(() => {

    fetchOrders();

  }, []);

  useLayoutEffect(() => {
    if (!expandedId) return undefined;

    const body = document.body;
    const previousOverflow = body.style.overflow;
    const previousPaddingRight = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      const currentPaddingRight = Number.parseFloat(window.getComputedStyle(body).paddingRight) || 0;
      body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`;
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setExpandedId(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      body.style.overflow = previousOverflow;
      body.style.paddingRight = previousPaddingRight;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [expandedId]);

  // =========================
  // SOCKET
  // =========================
  // useEffect(() => {

  //   socket.on(
  //     "order_status_updated",

  //     ({
  //       orderId,
  //       status,
  //     }) => {

  //       setOrders((prev) =>

  //         prev.map((o) =>

  //           o._id === orderId
  //             ? {
  //                 ...o,
  //                 status,
  //               }
  //             : o

  //         )

  //       );

  //       const statusText =
  //         STATUS_CONFIG[
  //           status
  //         ]?.text || status;

  //       toast.info(
  //         `Đơn hàng #${orderId.slice(-6)} → ${statusText}`
  //       );

  //     }
  //   );

  //   return () => {

  //     socket.off(
  //       "order_status_updated"
  //     );

  //   };

  // }, []);

  // =========================
  // FILTER
  // =========================
  const filteredOrders =

    activeTab === "all"

      ? orders

      : orders.filter(
          (o) =>
            o.status ===
            activeTab
        );

  // =========================
  // CANCEL ORDER
  // =========================
  const handleCancel =
    async (reason) => {
      if (!cancelTarget || cancelSubmitting) return;
      setCancelSubmitting(true);

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        await api.patch(

          `/orders/${cancelTarget._id}/cancel`,

          {
            reason,
          },

          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

        toast.success(
          "Đã hủy đơn hàng"
        );

        setCancelTarget(null);

        await fetchOrders();

      } catch (err) {

        toast.error(
          err.response?.data?.message || "Hủy thất bại"
        );

      } finally {
        setCancelSubmitting(false);
      }

    };

  // =========================
  // UPDATE ORDER
  // =========================
  const handleUpdateOrder =
    async (formData) => {

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        await api.patch(

          `/orders/${editTarget._id}`,

          formData,

          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

        toast.success(
          "Cập nhật đơn hàng thành công"
        );

        setEditTarget(null);

        fetchOrders();

      } catch (err) {

        toast.error(
          "Cập nhật thất bại"
        );

      }

    };

  // =========================
  // REBUY
  // =========================
  const handleRebuy =
    async (order) => {

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        for (const item of order.items) {

          if (
            !item.product?._id
          )
            continue;

          await api.post(

            "/cart",

            {
              productId:
                item.product._id,

              quantity:
                item.quantity,

              size:
                item.size || "",
            },

            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

        }

        window.dispatchEvent(
          new Event(
            "cart-changed"
          )
        );

        toast.success(
          "Đã thêm lại vào giỏ hàng"
        );

        navigate(
          "/shoppingcart"
        );

      } catch (error) {

        console.error(error);

        toast.error(
          "Mua lại thất bại"
        );

      }

    };

  // =========================
  // LOADING
  // =========================
  if (loading) {

    return (

      <div className="mo-loading">

        <div className="mo-spinner"></div>

      </div>

    );

  }

  return (

    <div className="mo-page">

      {/* HEADER */}
      <div className="mo-header">
        <div className="mo-title">
          <h2>
            <FaBox />
            Đơn hàng của tôi
          </h2>
          <p>Theo dõi trạng thái và lịch sử đơn hàng của bạn</p>
        </div>
        <span className="mo-order-count">{orders.length} đơn hàng</span>
      </div>

      {/* TABS */}
      <div className="mo-tabs">

        {tabs.map((tab) => {

          const count =
            tab.key === "all"

              ? orders.length

              : orders.filter(
                  (o) =>
                    o.status ===
                    tab.key
                ).length;

          return (

            <button
              key={tab.key}
              className={`mo-tab ${
                activeTab ===
                tab.key
                  ? "active"
                  : ""
              }`}
              onClick={() =>
                setActiveTab(
                  tab.key
                )
              }
            >

              {tab.label}

              <span>
                {count}
              </span>

            </button>

          );

        })}

      </div>

      {/* LIST */}
      <div className="mo-list">

        {filteredOrders.length === 0 && (
          <div className="mo-empty">Không có đơn hàng trong mục này.</div>
        )}

        {filteredOrders.map(
          (order) => {

            const sc =
              STATUS_CONFIG[
                order.status
              ] ||
              STATUS_CONFIG.pending;

            return (

              <div
                className="mo-card"
                key={order._id}
              >

                {/* ORDER SUMMARY */}
                <div className="mo-top">
                  <div className="mo-meta">
                    <div className="mo-meta-item">
                      <FaBox />
                      <div>
                        <span>Mã đơn</span>
                        <strong>#{order._id.slice(-6)}</strong>
                      </div>
                    </div>

                    <div className="mo-meta-item">
                      <FaCalendarAlt />
                      <div>
                        <span>Đặt lúc</span>
                        <strong>
                          {order.createdAt
                            ? new Date(order.createdAt).toLocaleString("vi-VN", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "--"}
                        </strong>
                      </div>
                    </div>

                    <div className="mo-meta-item mo-payment-meta">
                      <FaCreditCard />
                      <div>
                        <span>Thanh toán</span>
                        <strong>
                          {order.paymentMethod === "cod"
                            ? "Thanh toán khi nhận hàng (COD)"
                            : "Thanh toán qua MoMo"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="mo-top-status">
                    <div
                      className="mo-status"
                      style={{ background: sc.bg, color: sc.color }}
                    >
                      {sc.icon}
                      {sc.text}
                    </div>
                    <FaChevronDown className="mo-status-chevron" />
                  </div>
                </div>

                <div className="mo-card-main">
                  <div className="mo-items">
                    {order.items.map((item) => {
                      const itemPrice = getItemPrice(item);
                      return (
                        <div className="mo-item" key={item._id}>
                          <img src={item.product?.image} alt={item.product?.name || ""} />
                          <div className="mo-item-info">
                            <h4>{item.product?.name || "Sản phẩm đã xóa"}</h4>
                            {item.size && <p>Size: {item.size}</p>}
                            <p>x{item.quantity}</p>
                          </div>
                          <strong className="mo-item-price">
                            {(itemPrice * item.quantity).toLocaleString("vi-VN")}đ
                          </strong>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mo-order-total">
                    <span>Tổng tiền</span>
                    <strong>{(order.totalPrice || 0).toLocaleString("vi-VN")}đ</strong>
                  </div>

                  <div className="mo-actions">
                    <button
                      className="mo-detail-btn"
                      onClick={() => setExpandedId(order._id)}
                    >
                      <FaEye />
                      Xem chi tiết
                    </button>

                    {order.status === "pending" ? (
                      <>
                        <button className="edit-btn mo-action-btn" onClick={() => setEditTarget(order)}>
                          <FaEdit /> Sửa đơn
                        </button>
                        <button className="delete-btn mo-action-btn" onClick={() => setCancelTarget(order)}>
                          <FaTrash /> Hủy đơn
                        </button>
                      </>
                    ) : (order.status === "done" || order.status === "cancelled") ? (
                      <button className="rebuy-btn mo-action-btn" onClick={() => handleRebuy(order)}>
                        <FaUndo /> Mua lại
                      </button>
                    ) : null}
                  </div>
                </div>

              </div>
            );
          }
        )}
      </div>

      {expandedId && orders.find((order) => order._id === expandedId) && (
        <OrderDetailsModal
          order={orders.find((order) => order._id === expandedId)}
          getItemPrice={getItemPrice}
          onClose={() => setExpandedId(null)}
          onEdit={() => {
            const order = orders.find((item) => item._id === expandedId);
            setExpandedId(null);
            setEditTarget(order);
          }}
          onCancel={() => {
            const order = orders.find((item) => item._id === expandedId);
            setExpandedId(null);
            setCancelTarget(order);
          }}
          onRebuy={() => {
            const order = orders.find((item) => item._id === expandedId);
            handleRebuy(order);
          }}
        />
      )}

      {/* MODALS */}
      {cancelTarget && (

        <CancelModal
          order={cancelTarget}
          isSubmitting={cancelSubmitting}
          onConfirm={
            handleCancel
          }
          onClose={() =>
            !cancelSubmitting && setCancelTarget(null)
          }
        />

      )}

      {editTarget && (

        <EditModal
          order={editTarget}
          onClose={() =>
            setEditTarget(
              null
            )
          }
          onSave={
            handleUpdateOrder
          }
        />

      )}

    </div>

  );

}