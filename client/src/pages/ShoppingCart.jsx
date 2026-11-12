import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { 
  ShoppingCart as ShoppingCartIcon, 
  Trash2, 
  CreditCard, 
  ArrowLeft, 
  ArrowRight, 
  Tag, 
  Truck, 
  Check,
  Receipt
} from "lucide-react";

import api from "../services/api";
import { confirmAction } from "../services/notifications";
import { getProductPriceInfo } from "../untils/promotion";
import "../style/ShoppingCart.css";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function ShoppingCart() {


  const navigate = useNavigate();

  const [cart, setCart] = useState([]);

  const [selectedItems, setSelectedItems] = useState([]);
  const hasInitializedSelection = useRef(false);
  const [deliveryAddressId, setDeliveryAddressId] = useState(
    () => localStorage.getItem("selectedDeliveryAddressId") || "",
  );
  const [deliveryConfigured, setDeliveryConfigured] = useState(null);
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  // =================================
  // GET PRICE BY SIZE
  // =================================
  const getItemPrice = (item) => {
    let basePrice = item.product?.price || 0;

    if (item.size && item.product?.sizes?.length > 0) {
      const foundSize = item.product.sizes.find(
        (s) => s.size === item.size
      );
      basePrice = foundSize?.price || 0;
    }

    return getProductPriceInfo(item.product, basePrice).finalPrice;
  };

  const getItemOriginalPrice = (item) => {
    let basePrice = item.product?.price || 0;

    if (item.size && item.product?.sizes?.length > 0) {
      const foundSize = item.product.sizes.find(
        (s) => s.size === item.size
      );
      basePrice = foundSize?.price || 0;
    }

    return getProductPriceInfo(item.product, basePrice).originalPrice;
  };

  const getItemKey = (item) => {
    return `${item.product?._id || item.product}-${item.size || "default"}`;
  };

  // =================================
  // FETCH CART
  // =================================
  const fetchCart = async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await api.get("/cart", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const items = res.data.data?.items || [];
      setCart(items);
      const shouldSelectInitialItems =
        !hasInitializedSelection.current && items.length > 0;
      if (shouldSelectInitialItems) {
        hasInitializedSelection.current = true;
      }

      setSelectedItems((prev) => {
        const itemKeys = items.map((i) => getItemKey(i));
        if (shouldSelectInitialItems) return itemKeys;
        return prev.filter((key) => itemKeys.includes(key));
      });

      window.dispatchEvent(new Event("cart-changed"));
    } catch (error) {
      console.error(error);
    }
  };

  useRealtimeRefresh(fetchCart, [
    "cart:changed",
    "catalog:changed",
  ]);

  useEffect(() => {

    fetchCart();

  }, []);

  useEffect(() => {
    let active = true;
    const loadDeliverySettings = async () => {
      try {
        const [addressResponse, settingsResponse] = await Promise.all([
          api.get("/addresses"),
          api.get("/delivery/settings"),
        ]);
        if (!active) return;

        const addresses = (addressResponse.data.data || [])
          .filter((address) => address.isVietnamVerified !== false);
        const savedId = localStorage.getItem("selectedDeliveryAddressId") || "";
        const selectedAddress = addresses.find((address) => address._id === savedId)
          || addresses.find((address) => address.isDefault)
          || addresses[0];
        const nextAddressId = selectedAddress?._id || "";
        setDeliveryAddressId(nextAddressId);
        if (nextAddressId) {
          localStorage.setItem("selectedDeliveryAddressId", nextAddressId);
        } else {
          localStorage.removeItem("selectedDeliveryAddressId");
        }
        setDeliveryConfigured(Boolean(settingsResponse.data.configured));
        if (!settingsResponse.data.configured) {
          setQuoteError("Nhà hàng chưa cấu hình vị trí và phí giao hàng.");
        }
      } catch (error) {
        if (!active) return;
        setDeliveryConfigured(false);
        setQuoteError(error.response?.data?.message || "Không thể tải thông tin phí giao hàng.");
      }
    };

    const handleAddressChange = () => {
      setDeliveryAddressId(localStorage.getItem("selectedDeliveryAddressId") || "");
    };

    loadDeliverySettings();
    window.addEventListener("delivery-address-changed", handleAddressChange);
    return () => {
      active = false;
      window.removeEventListener("delivery-address-changed", handleAddressChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return undefined;
      if (!deliveryAddressId) {
        setDeliveryQuote(null);
        setQuoteLoading(false);
        if (deliveryConfigured) {
          setQuoteError("Chọn địa chỉ giao hàng để tính phí.");
        }
        return undefined;
      }
      if (deliveryConfigured !== true) return undefined;

      setQuoteLoading(true);
      setDeliveryQuote(null);
      setQuoteError("");
      return api.post("/delivery/quote", { addressId: deliveryAddressId })
        .then((response) => {
          if (active) {
            setDeliveryQuote({
              ...response.data.data,
              addressId: deliveryAddressId,
            });
          }
        })
        .catch((error) => {
          if (active) {
            setQuoteError(error.response?.data?.message || "Không thể tính phí giao hàng.");
          }
        })
        .finally(() => {
          if (active) setQuoteLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [deliveryAddressId, deliveryConfigured]);

  // =================================
  // CHECKBOX
  // =================================
  const toggleSelect = (item) => {
    const key = getItemKey(item);
    setSelectedItems((prev) =>
      prev.includes(key) ? prev.filter((i) => i !== key) : [...prev, key]
    );
  };

  const toggleSelectAll = (checked) => {
    setSelectedItems(checked ? cart.map((item) => getItemKey(item)) : []);
  };

  // =================================
  // INCREASE
  // =================================
  const increase = async (item) => {
    try {
      const token = localStorage.getItem("token");
      await api.post(
        "/cart",
        {
          productId: item.product._id,
          quantity: 1,
          size: item.size,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      fetchCart();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể tăng số lượng");
    }
  };

  // =================================
  // DECREASE
  // =================================
  const decrease = async (item) => {
    if (item.quantity <= 1) return;

    try {
      const token = localStorage.getItem("token");
      await api.post(
        "/cart",
        {
          productId: item.product._id,
          quantity: -1,
          size: item.size,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      fetchCart();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể giảm số lượng");
    }
  };

  const undoRemoveItem = async (item, wasSelected) => {
    try {
      const token = localStorage.getItem("token");
      await api.post(
        "/cart",
        {
          productId: item.product._id,
          quantity: item.quantity,
          size: item.size,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      await fetchCart();

      if (wasSelected) {
        const key = getItemKey(item);
        setSelectedItems((prev) => prev.includes(key) ? prev : [...prev, key]);
      }

      toast.success("Đã khôi phục sản phẩm vào giỏ hàng");
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể hoàn tác thao tác xóa");
    }
  };

  // =================================
  // REMOVE 1 ITEM
  // =================================
  const removeItem = async (item) => {
    try {
      const token = localStorage.getItem("token");
      const wasSelected = selectedItems.includes(getItemKey(item));
      await api.delete(`/cart/${item.product._id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        data: {
          size: item.size,
        },
      });
      await fetchCart();

      const toastId = toast.success(
        <div className="cart-undo-message">
          <span>Đã xóa {item.product?.name || "sản phẩm"} khỏi giỏ hàng</span>
          <button
            className="cart-undo-button"
            type="button"
            onClick={() => {
              toast.dismiss(toastId);
              undoRemoveItem(item, wasSelected);
            }}
          >
            Hoàn tác
          </button>
        </div>,
        { autoClose: 7000 }
      );
    } catch (error) {
      console.error(error);
      toast.error("Không thể xóa sản phẩm");
    }
  };

  // =================================
  // CLEAR ALL
  // =================================
  const handleClearAll = async () => {
    if (cart.length === 0) return;
    if (!(await confirmAction({
      title: "Xóa toàn bộ giỏ hàng?",
      message: "Tất cả sản phẩm trong giỏ sẽ bị xóa.",
      confirmText: "Xóa giỏ hàng",
    }))) return;

    try {
      const token = localStorage.getItem("token");
      for (const item of cart) {
        await api.delete(`/cart/${item.product._id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          data: {
            size: item.size,
          },
        });
      }
      setSelectedItems([]);
      fetchCart();
      toast.success("Đã làm trống giỏ hàng");
    } catch (error) {
      console.error(error);
      toast.error("Lỗi khi xóa giỏ hàng");
    }
  };

  // =================================
  // TOTAL & SUMMARY
  // =================================
  const selectedCart = cart.filter((item) =>
    selectedItems.includes(getItemKey(item))
  );
  const allSelected = cart.length > 0 && selectedCart.length === cart.length;

  const subtotal = selectedCart.reduce((sum, item) => {
    return sum + getItemPrice(item) * item.quantity;
  }, 0);

  const originalSubtotal = selectedCart.reduce((sum, item) => {
    return sum + getItemOriginalPrice(item) * item.quantity;
  }, 0);

  const discount = Math.max(0, originalSubtotal - subtotal);

  const currentDeliveryQuote = deliveryQuote?.addressId === deliveryAddressId
    ? deliveryQuote
    : null;
  const shippingFee = selectedCart.length === 0 ? 0 : currentDeliveryQuote?.deliveryFee;
  const totalPayment = selectedCart.length === 0
    ? 0
    : currentDeliveryQuote
      ? subtotal + currentDeliveryQuote.deliveryFee
      : null;

  const handleCheckout = () => {
    if (selectedCart.length === 0) {
      toast.error("Vui lòng chọn sản phẩm để thanh toán");
      return;
    }

    localStorage.setItem("checkoutItems", JSON.stringify(selectedCart));
    navigate("/checkout");
  };

  return (
    <div className="shopping-cart-page">
      <div className="shopping-cart-container">
        {/* ================= CỘT TRÁI: GIỎ HÀNG CỦA BẠN ================= */}
        <div className="cart-main-card">
          <div className="cart-header-row">
            <div className="cart-header-title-box">
              <ShoppingCartIcon className="cart-header-icon" />
              <div>
                <h1>Giỏ hàng của bạn</h1>
                <p>Kiểm tra lại đơn hàng trước khi thanh toán nhé!</p>
              </div>
            </div>

            {cart.length > 0 && (
              <div className="cart-header-actions">
                <label className="cart-select-all">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={(event) => toggleSelectAll(event.target.checked)}
                  />
                  <span>Chọn tất cả</span>
                </label>
                <button
                  className="cart-clear-all-btn"
                  onClick={handleClearAll}
                  type="button"
                >
                  <Trash2 size={16} />
                  <span>Xóa tất cả</span>
                </button>
              </div>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="cart-empty-box">
              <div className="cart-empty-icon-wrap">
                <ShoppingCartIcon size={44} />
              </div>
              <h3>Giỏ hàng của bạn đang trống</h3>
              <p>Hãy thêm món ăn yêu thích vào giỏ và quay lại đặt hàng nhé!</p>
              <button
                className="cart-btn-continue"
                onClick={() => navigate("/")}
                type="button"
              >
                <ArrowLeft size={18} />
                <span>Tiếp tục mua sắm</span>
              </button>
            </div>
          ) : (
            <>
              {/* DANH SÁCH MÓN ĂN */}
              <div className="cart-items-list">
                {cart.map((item) => {
                  const key = getItemKey(item);
                  const isChecked = selectedItems.includes(key);
                  const itemPrice = getItemPrice(item);
                  const origPrice = getItemOriginalPrice(item);
                  const hasDiscount = origPrice > itemPrice;
                  const lineTotal = itemPrice * item.quantity;

                  return (
                    <div key={key} className="cart-item-card">
                      {/* Checkbox */}
                      <label className="cart-custom-checkbox">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelect(item)}
                        />
                        <span className="cart-checkbox-mark">
                          {isChecked && <Check size={14} strokeWidth={3} />}
                        </span>
                      </label>

                      {/* Image */}
                      <div className="cart-item-img-wrapper">
                        <img
                          src={item.product?.image}
                          alt={item.product?.name}
                          className="cart-item-img"
                        />
                      </div>

                      {/* Thông tin */}
                      <div className="cart-item-details">
                        <h3 className="cart-item-name">
                          {item.product?.name}
                        </h3>
                        {item.size && (
                          <p className="cart-item-size">Size: {item.size}</p>
                        )}
                        <div className="cart-item-prices">
                          <span className="cart-item-price-current">
                            {itemPrice.toLocaleString("vi-VN")}đ
                          </span>
                          {hasDiscount && (
                            <span className="cart-item-price-old">
                              {origPrice.toLocaleString("vi-VN")}đ
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Bộ đếm số lượng */}
                      <div className="cart-qty-control">
                        <button
                          className="cart-qty-btn"
                          onClick={() => decrease(item)}
                          type="button"
                        >
                          -
                        </button>
                        <span className="cart-qty-val">{item.quantity}</span>
                        <button
                          className="cart-qty-btn"
                          onClick={() => increase(item)}
                          type="button"
                        >
                          +
                        </button>
                      </div>

                      {/* Tổng tiền món */}
                      <div className="cart-item-line-total">
                        {lineTotal.toLocaleString("vi-VN")}đ
                      </div>

                      {/* Nút xóa */}
                      <button
                        className="cart-item-del-btn"
                        onClick={() => removeItem(item)}
                        title="Xóa món này"
                        type="button"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* BANNER ƯU ĐÃI MIỄN PHÍ VẬN CHUYỂN */}
              <div className="cart-free-ship-banner" role="status">
                <div className="cart-free-ship-left">
                  <Tag className="cart-free-ship-tag-icon" />
                  <div className="cart-free-ship-text">
                    <h4>Phí giao hàng theo địa chỉ</h4>
                    <p>
                      {quoteLoading
                        ? "Đang tính phí giao hàng..."
                        : currentDeliveryQuote
                          ? `Khoảng cách ${currentDeliveryQuote.distanceKm} km`
                          : quoteError || "Chọn địa chỉ giao hàng ở bước thanh toán để xem phí."}
                    </p>
                  </div>
                </div>
                <Truck className="cart-free-ship-truck-icon" />
              </div>
            </>
          )}
        </div>

        {/* ================= CỘT PHẢI: TỔNG ĐƠN HÀNG ================= */}
        <div className="cart-summary-card">
          <div className="cart-summary-header">
            <Receipt className="cart-summary-header-icon" />
            <h2>Tổng đơn hàng</h2>
          </div>

          <div className="cart-summary-rows">
            <div className="cart-summary-row">
              <span>Tạm tính</span>
              <span>{subtotal.toLocaleString("vi-VN")}đ</span>
            </div>

            <div className="cart-summary-row discount-row">
              <span>Giảm giá</span>
              <span>
                {discount > 0 ? `-${discount.toLocaleString("vi-VN")}đ` : "- 0đ"}
              </span>
            </div>

            <div className="cart-summary-row">
              <span>Phí giao hàng</span>
              <span>
                {selectedCart.length === 0
                  ? "0đ"
                  : quoteLoading
                    ? "Đang tính..."
                    : Number.isFinite(shippingFee)
                      ? `${shippingFee.toLocaleString("vi-VN")}đ`
                      : quoteError || "Chưa có địa chỉ"}
              </span>
            </div>
          </div>

          <div className="cart-summary-divider" />

          <div className="cart-summary-total-row">
            <span className="cart-summary-total-label">Tổng thanh toán</span>
            <span className="cart-summary-total-amount">
              {totalPayment === null ? "Chưa xác định" : `${totalPayment.toLocaleString("vi-VN")}đ`}
            </span>
          </div>

          <div className="cart-summary-actions">
            <button
              className="cart-btn-checkout"
              onClick={handleCheckout}
              type="button"
            >
              <CreditCard size={19} />
              <span>Thanh toán ngay &rarr;</span>
            </button>

            <button
              className="cart-btn-continue"
              onClick={() => navigate("/")}
              type="button"
            >
              <ArrowLeft size={18} />
              <span>Tiếp tục mua sắm</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}