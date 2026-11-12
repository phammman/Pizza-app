import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import QRCode from "qrcode";
import {
  FaCheckCircle,
  FaClipboardList,
  FaCreditCard,
  FaMapMarkerAlt,
  FaMoneyBillWave,
  FaMobileAlt,
  FaShieldAlt,
  FaStickyNote,
  FaTruck,
  FaEdit,
  FaTrash,
  FaPlus,
  FaStar,
} from "react-icons/fa";

import api from "../services/api";
import { confirmAction } from "../services/notifications";
import { getProductPriceInfo } from "../untils/promotion";
import DeliveryAddressForm from "../components/DeliveryAddressForm";
import "../style/CheckoutAddress.css";

export default function Checkout() {

  const navigate = useNavigate();

  const [cart, setCart] = useState([]);

  const [momoPayment, setMomoPayment] = useState(null);

  const [momoQrImage, setMomoQrImage] = useState("");

  const [loading, setLoading] =
    useState(true);
  const [submitting, setSubmitting] = useState(false);
  const submitInProgress = useRef(false);

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState(
    () => localStorage.getItem("selectedDeliveryAddressId") || "",
  );
  const [deliveryConfigured, setDeliveryConfigured] = useState(null);
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState(null);
  const [savingAddress, setSavingAddress] = useState(false);

  const [formData, setFormData] =
    useState({
      note: "",
      paymentMethod: "cod",
    });

  // =========================
  // GET ITEM PRICE
  // =========================

  const getItemPrice = (item) => {
    let basePrice = item.product?.price || 0;

    if (item.size && item.product?.sizes?.length > 0) {
      const matchedSize = item.product.sizes.find((size) => size.size === item.size);
      if (matchedSize) basePrice = matchedSize.price;
    }

    return getProductPriceInfo(item.product, basePrice).finalPrice;
  };

  // =========================
  // FETCH CART
  // =========================

  const fetchCart = async () => {

    try {

      const token =
        localStorage.getItem("token");

      const res = await api.get(
        "/cart",
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
          },
        }
      );

      const selectedCheckout =
        JSON.parse(
          localStorage.getItem(
            "checkoutItems"
          )
        ) || [];

      if (
        selectedCheckout.length > 0
      ) {

        setCart(selectedCheckout);

      } else {

        setCart(
          res.data.data?.items || []
        );

      }

    } catch (error) {

      console.error(error);

      toast.error(
        "Không thể tải giỏ hàng"
      );

    } finally {

      setLoading(false);

    }

  };

  useEffect(() => {

    fetchCart();

  }, []);

  const fetchSavedAddresses = async (preferredId = "") => {
    try {
      const response = await api.get("/addresses");
      const addresses = response.data.data || [];
      setSavedAddresses(addresses);
      const verifiedAddresses = addresses.filter((address) => address.isVietnamVerified !== false);
      setSelectedAddressId((currentId) => {
        if (preferredId && verifiedAddresses.some((address) => address._id === preferredId)) return preferredId;
        if (verifiedAddresses.some((address) => address._id === currentId)) return currentId;
        return verifiedAddresses.find((address) => address.isDefault)?._id || verifiedAddresses[0]?._id || "";
      });
    } catch (error) {
      console.error(error);
      toast.error("Không tải được sổ địa chỉ");
    }
  };

  const fetchDeliverySettings = async () => {
    try {
      const response = await api.get("/delivery/settings");
      setDeliveryConfigured(Boolean(response.data.configured));
    } catch (error) {
      console.error(error);
      setDeliveryConfigured(false);
    }
  };

  useEffect(() => {
    fetchSavedAddresses();
    fetchDeliverySettings();
  }, []);

  useEffect(() => {
    if (selectedAddressId) {
      localStorage.setItem("selectedDeliveryAddressId", selectedAddressId);
    } else {
      localStorage.removeItem("selectedDeliveryAddressId");
    }
    window.dispatchEvent(new Event("delivery-address-changed"));
  }, [selectedAddressId]);

  useEffect(() => {
    const syncSelectedAddress = () => {
      setSelectedAddressId(localStorage.getItem("selectedDeliveryAddressId") || "");
    };
    window.addEventListener("delivery-address-changed", syncSelectedAddress);
    return () => window.removeEventListener("delivery-address-changed", syncSelectedAddress);
  }, []);

  useEffect(() => {
    if (!selectedAddressId || deliveryConfigured === null) {
      setDeliveryQuote(null);
      setQuoteError("");
      return undefined;
    }

    if (!deliveryConfigured) {
      setDeliveryQuote(null);
      setQuoteError("Nhà hàng chưa cấu hình vị trí và phí giao hàng.");
      return undefined;
    }

    let cancelled = false;
    setQuoteLoading(true);
    setDeliveryQuote(null);
    setQuoteError("");
    api.post("/delivery/quote", { addressId: selectedAddressId })
      .then((response) => {
        if (!cancelled) setDeliveryQuote(response.data.data);
      })
      .catch((error) => {
        if (!cancelled) {
          setQuoteError(error.response?.data?.message || "Không thể tính phí giao hàng.");
        }
      })
      .finally(() => {
        if (!cancelled) setQuoteLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedAddressId, deliveryConfigured]);

  useEffect(() => {
    let cancelled = false;
    const qrPayload = momoPayment?.qrCodeUrl || momoPayment?.deeplink || momoPayment?.payUrl;

    if (!qrPayload) {
      setMomoQrImage("");
      return undefined;
    }

    QRCode.toDataURL(qrPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 320,
    })
      .then((image) => {
        if (!cancelled) setMomoQrImage(image);
      })
      .catch(() => {
        if (!cancelled) setMomoQrImage("");
      });

    return () => {
      cancelled = true;
    };
  }, [momoPayment]);

  // =========================
  // TOTAL
  // =========================

  const total = cart.reduce(

    (sum, item) =>

      sum +
      getItemPrice(item) *
        item.quantity,

    0

  );
  const originalTotal = cart.reduce((sum, item) => {
    const product = item.product;
    const basePrice = item.size && product?.sizes?.length
      ? product.sizes.find((size) => size.size === item.size)?.price || 0
      : product?.price || 0;
    return sum + getProductPriceInfo(product, basePrice).originalPrice * item.quantity;
  }, 0);
  const discount = Math.max(0, originalTotal - total);
  const selectedAddress = savedAddresses.find((address) => address._id === selectedAddressId);
  const totalWithDelivery = total + (deliveryQuote?.deliveryFee || 0);

  // =========================
  // HANDLE CHANGE
  // =========================

  const handleChange = (e) => {

    setFormData({
      ...formData,
      [e.target.name]:
        e.target.value,
    });

  };

  const saveAddress = async (addressData) => {
    setSavingAddress(true);
    try {
      const response = editingAddress
        ? await api.patch(`/addresses/${editingAddress._id}`, addressData)
        : await api.post("/addresses", addressData);
      const savedAddress = response.data.data;
      await fetchSavedAddresses(savedAddress._id);
      setAddressDialogOpen(false);
      setEditingAddress(null);
      toast.success(editingAddress ? "Đã cập nhật địa chỉ" : "Đã lưu địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu địa chỉ");
    } finally {
      setSavingAddress(false);
    }
  };

  const deleteAddress = async (address) => {
    if (!(await confirmAction({
      title: "Xóa địa chỉ?",
      message: `Bạn có chắc muốn xóa địa chỉ “${address.label}” không?`,
      confirmText: "Xóa địa chỉ",
    }))) return;
    try {
      await api.delete(`/addresses/${address._id}`);
      await fetchSavedAddresses();
      toast.success("Đã xóa địa chỉ");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể xóa địa chỉ");
    }
  };

  const makeDefaultAddress = async (address) => {
    try {
      await api.patch(`/addresses/${address._id}/default`);
      await fetchSavedAddresses(address._id);
      toast.success("Đã đặt địa chỉ mặc định");
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể cập nhật địa chỉ mặc định");
    }
  };

  // =========================
  // PLACE ORDER
  // =========================

  const placeOrder = async () => {
    if (submitInProgress.current) return;

    if (!selectedAddressId) {
      toast.error("Vui lòng chọn hoặc thêm địa chỉ giao hàng");
      return;
    }

    if (!deliveryQuote) {
      toast.error(quoteError || "Đang chờ xác nhận phí giao hàng");
      return;
    }

    if (cart.length === 0) {

      toast.error(
        "Không có sản phẩm để thanh toán"
      );

      return;

    }

    submitInProgress.current = true;
    setSubmitting(true);

    try {

      const selectedItems =
        cart.map((item) => ({

          product:
            item.product._id,

          quantity:
            item.quantity,

          size:
            item.size || null,

        }));

      const requestPayload = {
        addressId: selectedAddressId,
        note: formData.note,
        paymentMethod: formData.paymentMethod,
        selectedItems,
      };
      const requestSignature = JSON.stringify(requestPayload);
      const idempotencyStorageKey = "checkoutIdempotency";
      let storedCheckout;
      try {
        storedCheckout = JSON.parse(localStorage.getItem(idempotencyStorageKey) || "null");
      } catch {
        storedCheckout = null;
      }
      const idempotencyKey = storedCheckout?.signature === requestSignature &&
        typeof storedCheckout.key === "string"
        ? storedCheckout.key
        : crypto.randomUUID();
      localStorage.setItem(idempotencyStorageKey, JSON.stringify({
        signature: requestSignature,
        key: idempotencyKey,
      }));

      const token = localStorage.getItem("token");
      const res = await api.post(

        "/orders/checkout",

        requestPayload,

        {
          headers: {
            "Idempotency-Key": idempotencyKey,
            Authorization:
              `Bearer ${token}`,
          },
        }

      );

      console.log(
        "ORDER SUCCESS:",
        res.data
      );

      const momoResp = res.data?.data?.momo;
      if (formData.paymentMethod === "momo" && momoResp) {
        localStorage.removeItem(idempotencyStorageKey);
        localStorage.removeItem("checkoutItems");
        window.dispatchEvent(new Event("cart-changed"));
        setMomoPayment(momoResp);
        return;
      }

      toast.success("Đặt hàng thành công");
      localStorage.removeItem(idempotencyStorageKey);
      // clear checkout local
      localStorage.removeItem("checkoutItems");
      // update cart badge realtime
      window.dispatchEvent(new Event("cart-changed"));
      navigate("/my-orders");

    } catch (error) {

      console.error(
        "CHECKOUT ERROR:",
        error.response?.data ||
          error
      );

      if (error.response?.data?.code === "PAYMENT_FAILED") {
        localStorage.removeItem("checkoutIdempotency");
      }

      toast.error(

        error.response?.data
          ?.message ||

          "Đặt hàng thất bại"

      );

    } finally {
      submitInProgress.current = false;
      setSubmitting(false);
    }

  };

  if (loading) {

    return (
      <div className="checkout-loading">
        Đang tải...
      </div>
    );

  }

  return (

    <>
      <form
        className="checkout-container"
        onSubmit={(event) => {
          event.preventDefault();
          placeOrder();
        }}
      >
        <div className="checkout-wrapper">
          <section className="checkout-form-panel">
            <header className="checkout-panel-heading">
              <FaCreditCard />
              <div>
                <h1>Thanh toán</h1>
                <p>Vui lòng điền thông tin để hoàn tất đơn hàng</p>
              </div>
            </header>

            <section className="checkout-information checkout-address-information">
              <h2>
                <span><FaMapMarkerAlt />Địa chỉ giao hàng</span>
                <button
                  className="checkout-add-address"
                  type="button"
                  onClick={() => { setEditingAddress(null); setAddressDialogOpen(true); }}
                >
                  <FaPlus /> Thêm địa chỉ
                </button>
              </h2>
              <div className="checkout-address-list">
                {savedAddresses.length === 0 ? (
                  <div className="checkout-no-address">
                    <FaMapMarkerAlt />
                    <span>Chưa có địa chỉ giao hàng. Thêm địa chỉ để chọn ghim trên bản đồ.</span>
                    <button type="button" onClick={() => setAddressDialogOpen(true)}>Thêm địa chỉ</button>
                  </div>
                ) : savedAddresses.map((address) => (
                  <article
                    className={`checkout-address-card${selectedAddressId === address._id ? " selected" : ""}${address.isVietnamVerified === false ? " invalid" : ""}`}
                    key={address._id}
                  >
                    <label className="checkout-address-choice">
                      <input
                        type="radio"
                        name="deliveryAddress"
                        checked={selectedAddressId === address._id}
                        disabled={address.isVietnamVerified === false}
                        onChange={() => setSelectedAddressId(address._id)}
                      />
                      <span className="checkout-address-copy">
                        <span className="checkout-address-title">
                          <strong>{address.label}</strong>
                          {address.isDefault && <small><FaStar /> Mặc định</small>}
                        </span>
                        <span>{address.recipientName} · {address.phone}</span>
                        <span>{address.address}</span>
                        {address.details && <small>{address.details}</small>}
                        {address.isVietnamVerified === false && <small className="checkout-address-invalid">{address.locationError || "Địa chỉ không hợp lệ tại Việt Nam"}</small>}
                      </span>
                    </label>
                    <div className="checkout-address-actions">
                      {!address.isDefault && (
                        <button type="button" onClick={() => makeDefaultAddress(address)}>Đặt mặc định</button>
                      )}
                      <button
                        type="button"
                        aria-label={`Sửa địa chỉ ${address.label}`}
                        title="Sửa địa chỉ"
                        onClick={() => { setEditingAddress(address); setAddressDialogOpen(true); }}
                      ><FaEdit /></button>
                      <button
                        type="button"
                        aria-label={`Xóa địa chỉ ${address.label}`}
                        title="Xóa địa chỉ"
                        onClick={() => deleteAddress(address)}
                      ><FaTrash /></button>
                    </div>
                  </article>
                ))}
              </div>
              {selectedAddress && (
                <p className="checkout-address-coordinates">
                  Đã chọn tọa độ {Number(selectedAddress.latitude).toFixed(5)}, {Number(selectedAddress.longitude).toFixed(5)}
                </p>
              )}
              <div className={`checkout-delivery-estimate${quoteError ? " error" : ""}`} role="status">
                {quoteLoading
                  ? "Đang tính khoảng cách đường bộ và phí giao hàng..."
                  : quoteError || (deliveryQuote
                    ? `Khoảng cách đường bộ ${deliveryQuote.distanceKm} km · tính phí ${deliveryQuote.billableKm} km`
                    : "Chọn địa chỉ để tính phí giao hàng")}
              </div>
            </section>

            <div className="checkout-fields checkout-note-fields">
              <label className="checkout-field checkout-field-wide checkout-note-field">
                <span><FaStickyNote />Ghi chú giao hàng</span>
                <textarea
                  name="note"
                  placeholder="Ví dụ: Giao hàng trước 17h, để ở cổng..."
                  value={formData.note}
                  onChange={handleChange}
                />
              </label>
            </div>

            <section className="checkout-payment-section">
              <h2><FaCreditCard />Phương thức thanh toán</h2>
              <div className="checkout-payment-options">
                <label className={`checkout-payment-option ${formData.paymentMethod === "cod" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={formData.paymentMethod === "cod"}
                    onChange={handleChange}
                  />
                  <span className="checkout-payment-icon"><FaMoneyBillWave /></span>
                  <span className="checkout-payment-copy">
                    <strong>Thanh toán khi nhận hàng</strong>
                    <small>(COD)</small>
                  </span>
                  {formData.paymentMethod === "cod" && <FaCheckCircle className="checkout-payment-check" />}
                </label>

                <label className={`checkout-payment-option ${formData.paymentMethod === "momo" ? "selected" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="momo"
                    checked={formData.paymentMethod === "momo"}
                    onChange={handleChange}
                  />
                  <span className="checkout-payment-icon"><FaMobileAlt /></span>
                  <span className="checkout-payment-copy">
                    <strong>Thanh toán MoMo</strong>
                    <small>Quét mã QR sau khi đặt hàng</small>
                  </span>
                  {formData.paymentMethod === "momo" && <FaCheckCircle className="checkout-payment-check" />}
                </label>
              </div>
            </section>

            <div className="checkout-form-footer">
              <div className="checkout-security-note">
                <FaShieldAlt />
                <span>
                  <strong>Thông tin của bạn được bảo mật tuyệt đối</strong>
                  <small>Chúng tôi cam kết bảo vệ thông tin cá nhân của bạn.</small>
                </span>
              </div>
              <button className="place-order-btn" type="submit" disabled={!selectedAddressId || !deliveryQuote || quoteLoading || submitting}>
                <FaCreditCard />{submitting ? "Đang xử lý..." : "Đặt hàng"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </section>

          <aside className="checkout-products">
            <h2>
              <span><FaClipboardList />Đơn hàng của bạn</span>
              <small>{cart.length} món</small>
            </h2>

            {cart.length === 0 ? (
              <p className="checkout-empty">Không có sản phẩm nào</p>
            ) : (
              <div className="checkout-items">
                {cart.map((item) => {
                  const itemPrice = getItemPrice(item);
                  return (
                    <div
                      key={`${item.product._id}-${item.size || "default"}`}
                      className="checkout-item"
                    >
                      <img src={item.product.image} alt={item.product.name} />
                      <div className="checkout-item-info">
                        <h3>{item.product.name}</h3>
                        <p>SL: {item.quantity}</p>
                        {item.size && <p>Size: {item.size}</p>}
                        <p>Đơn giá: {itemPrice.toLocaleString("vi-VN")}đ</p>
                      </div>
                      <strong className="checkout-price">
                        {(itemPrice * item.quantity).toLocaleString("vi-VN")}đ
                      </strong>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="checkout-subtotal">
              <span>Tạm tính</span>
              <strong>{total.toLocaleString("vi-VN")}đ</strong>
            </div>
            <div className="checkout-subtotal">
              <span>Giảm giá</span>
              <strong>{discount > 0 ? `-${discount.toLocaleString("vi-VN")}đ` : "- 0đ"}</strong>
            </div>
            <div className="checkout-delivery-row">
              <span>Phí giao hàng</span>
              <strong>
                {quoteLoading ? "Đang tính..." : deliveryQuote ? `${deliveryQuote.deliveryFee.toLocaleString("vi-VN")}đ` : quoteError || "Chọn địa chỉ để tính"}
              </strong>
            </div>
            <div className="checkout-total">
              <span>Tổng tiền</span>
              <strong>{deliveryQuote ? `${totalWithDelivery.toLocaleString("vi-VN")}đ` : "--"}</strong>
            </div>

            <div className="checkout-assurances">
              <div><FaTruck /><span><strong>Giao hàng</strong><small>Theo khung giờ đã chọn</small></span></div>
              <div><FaShieldAlt /><span><strong>Thanh toán an toàn</strong><small>Bảo mật thông tin</small></span></div>
            </div>
          </aside>
        </div>
      </form>

      {addressDialogOpen && (
        <DeliveryAddressForm
          initialAddress={editingAddress}
          saving={savingAddress}
          onCancel={() => { setAddressDialogOpen(false); setEditingAddress(null); }}
          onSave={saveAddress}
        />
      )}

      {momoPayment && (
        <div className="momo-overlay" role="dialog" aria-modal="true" aria-labelledby="momo-title">
          <div className="momo-modal">
            <button
              className="momo-close"
              type="button"
              onClick={() => setMomoPayment(null)}
              aria-label="Đóng"
            >
              ×
            </button>
            <h2 id="momo-title">Thanh toán qua MoMo</h2>
            <p>Quét mã QR bằng ứng dụng MoMo để hoàn tất thanh toán.</p>
            {momoQrImage ? (
              <img className="momo-qr" src={momoQrImage} alt="Mã QR thanh toán MoMo" />
            ) : (
              <p className="momo-warning">MoMo không trả về mã QR cho giao dịch này.</p>
            )}
            {momoPayment.payUrl && (
              <a className="momo-pay-link" href={momoPayment.payUrl} target="_blank" rel="noreferrer">
                Mở trang thanh toán MoMo
              </a>
            )}
            <button className="momo-done" type="button" onClick={() => navigate("/my-orders")}>
              Tôi đã thanh toán
            </button>
          </div>
        </div>
      )}
    </>

  );

}