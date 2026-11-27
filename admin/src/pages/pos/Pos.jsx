import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import "../../style/pos.css";
import AddPos from "./AddPos";
import api from "../../services/api";
import socket from "../../services/socket";
import { toast } from "react-toastify";
import QRCode from "qrcode";

function Pos() {

  const getAvailableStock = (product, size = null) => {
    if (product.sizes?.length > 0) {
      return product.sizes.find((entry) => entry.size === size)?.stock || 0;
    }
    return product.stock || 0;
  };

  const [showSizeModal, setShowSizeModal] = useState(false);

  const [selectedPizza, setSelectedPizza] = useState(null);

  const handleSelectSize = (sizeObj) => {

    if (getAvailableStock(selectedPizza, sizeObj.size) < 1) {
      toast.error("Sản phẩm đã hết hàng");
      return;
    }

    addProductToOrder({
      ...selectedPizza,

      selectedSize: sizeObj.size,

      price: sizeObj.price,
    });

    setShowSizeModal(false);

    setSelectedPizza(null);

  };

  const { tabs, activeTab, setTabs, search} = useOutletContext();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [selectedCategory, setSelectedCategory] =
    useState("");

  const [orders, setOrders] = useState(() => {
    const savedOrders = {};

    tabs.forEach((tab) => {
      const savedOrder = localStorage.getItem(`pos-order-${tab.id}`);
      if (savedOrder) {
        savedOrders[tab.id] = JSON.parse(savedOrder);
      }
    });

    return savedOrders;
  });

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [momoPayment, setMomoPayment] = useState(null);

  const [momoQrImage, setMomoQrImage] = useState("");

  const [momoOrderId, setMomoOrderId] = useState(null);

  const [isPaymentConfirmed, setIsPaymentConfirmed] = useState(false);

  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState(null);

  const [posOrderId, setPosOrderId] = useState(null);

  const [isOrderCompleted, setIsOrderCompleted] = useState(false);

  const [isCompletingOrder, setIsCompletingOrder] = useState(false);

  const currentTab = tabs.find((tab) => tab.id === activeTab);
  const isTabCompleted = Boolean(currentTab?.completed);

  useEffect(() => {
    setIsOrderCompleted(isTabCompleted);
    setPosOrderId(currentTab?.orderId || null);
  }, [activeTab, currentTab?.completed, currentTab?.orderId, isTabCompleted]);

  useEffect(() => {
    Object.entries(orders).forEach(([tabId, order]) => {
      localStorage.setItem(`pos-order-${tabId}`, JSON.stringify(order));
    });
  }, [orders]);

  useEffect(() => {
    const payload = momoPayment?.qrCodeUrl || momoPayment?.deeplink || momoPayment?.payUrl;

    if (!payload) {
      setMomoQrImage("");
      return undefined;
    }

    let cancelled = false;
    QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 2, width: 320 })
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

  useEffect(() => {
    if (!momoOrderId || isPaymentConfirmed) return undefined;

    const checkPayment = async () => {
      try {
        const response = await api.get(`/orders/${momoOrderId}`);
        const paymentStatus = response.data?.data?.paymentStatus;

        if (paymentStatus === "paid") {
          setIsPaymentConfirmed(true);
          toast.success("MoMo đã thanh toán thành công");
        }
      } catch (error) {
        console.error("Không thể kiểm tra thanh toán MoMo:", error);
      }
    };

    checkPayment();
    const intervalId = window.setInterval(checkPayment, 3000);

    return () => window.clearInterval(intervalId);
  }, [momoOrderId, isPaymentConfirmed]);

  const createPosOrder = async (paymentMethod) => {

    if (currentOrder.length === 0) {
      toast.error("Chưa có sản phẩm trong đơn");
      return;
    }

    setIsSubmitting(true);

    try {

      const payload = {
        items: currentOrder.map((item) => ({
          product: item._id,
          quantity: item.quantity,
          size: item.selectedSize || null,
          price: item.price,
          name: item.name,
          image: item.image,
        })),
        customerName: currentTab?.isNamed ? currentTab.name : "Khách tại quầy",
        note: `Đơn POS: ${currentTab?.name || "Không rõ bàn"}`,
        paymentMethod,
      };

      const response = await api.post("/orders/pos", payload);

      const order = response.data?.data?.order;
      setPosOrderId(order?._id || null);
      setTabs((currentTabs) => currentTabs.map((tab) => (
        tab.id === activeTab
          ? { ...tab, completed: false, orderId: order?._id || null }
          : tab
      )));

      if (paymentMethod === "momo") {
        const momo = response.data?.data?.momo;
        setMomoPayment(momo);
        setMomoOrderId(order?._id || null);
        setIsPaymentConfirmed(false);
      } else {
        setIsPaymentConfirmed(true);
      }

      setIsPaymentModalOpen(false);

    } catch (error) {

      toast.error(
        error.response?.data?.message || "Lưu đơn hàng thất bại"
      );

    } finally {
      setIsSubmitting(false);
    }

  };

  const handleCheckout = () => {
    if (currentOrder.length === 0) {
      toast.error("Chưa có sản phẩm trong đơn");
      return;
    }

    setSelectedPaymentMethod(null);
    setIsPaymentModalOpen(true);
  };

  const handleCompleteOrder = async () => {
    if (!posOrderId || isOrderCompleted || isCompletingOrder) return;

    setIsCompletingOrder(true);

    try {
      await api.put(`/orders/${posOrderId}/status`, { status: "done" });
      setIsOrderCompleted(true);
      setMomoPayment(null);
      setMomoOrderId(null);
      setTabs((currentTabs) => currentTabs.map((tab) => (
        tab.id === activeTab
          ? { ...tab, completed: true, orderId: posOrderId }
          : tab
      )));
      toast.success("Đơn hàng đã hoàn thành");
    } catch (error) {
      toast.error(error.response?.data?.message || "Hoàn tất đơn hàng thất bại");
    } finally {
      setIsCompletingOrder(false);
    }
  };

  useEffect(() => {

  const fetchProducts = async () => {

    try {

      const res = await api.get(
        `/products?search=${search}`
      );

      setProducts(res.data.data);

    } catch (error) {

      console.error(error);

    }

  };

  const fetchCategories = async () => {
    try {
      const response = await api.get("/categories");
      setCategories(response.data.data || []);
    } catch (error) {
      console.error("Không thể tải danh mục cho POS:", error);
      toast.error(error.response?.data?.message || "Không thể tải danh mục");
    }
  };

  const handleReconnect = () => fetchProducts();

  fetchProducts();
  fetchCategories();
  socket.on("catalog:changed", fetchProducts);
  socket.on("catalog:changed", fetchCategories);
  window.addEventListener("realtime:resync", handleReconnect);

  return () => {
    socket.off("catalog:changed", fetchProducts);
    socket.off("catalog:changed", fetchCategories);
    window.removeEventListener("realtime:resync", handleReconnect);
  };
}, [search]);

  const handleAddProduct = (product) => {

    if (getAvailableStock(product) < 1 && !product.sizes?.length) {
      toast.error("Sản phẩm đã hết hàng");
      return;
    }

    if (isTabCompleted) {
      toast.info("Đơn hàng đã hoàn tất, không thể thêm sản phẩm");
      return;
    }

    if (
      product.sizes &&
      product.sizes.length > 0
    ) {

      setSelectedPizza(product);

      setShowSizeModal(true);

      return;
    }

    addProductToOrder({
      ...product,
      price: product.price,
    });

  };

  const addProductToOrder = (product) => {

    if (isTabCompleted) {
      toast.info("Đơn hàng đã hoàn tất, không thể thêm sản phẩm");
      return;
    }

    if (!posOrderId) {
      setIsOrderCompleted(false);
    }

    setOrders((prev) => {

      const currentOrder =
        prev[activeTab] || [];

      const exist =
        currentOrder.find(
          (p) =>
            p._id === product._id &&
            p.selectedSize ===
              product.selectedSize
        );

        const availableStock = getAvailableStock(product, product.selectedSize);
        const currentQuantity = exist?.quantity || 0;
        if (currentQuantity >= availableStock) {
          toast.error("Sản phẩm không đủ số lượng tồn kho");
          return prev;
        }

      let newOrder;

      if (exist) {

        newOrder =
          currentOrder.map((p) =>

            p._id === product._id &&
            p.selectedSize ===
              product.selectedSize

              ? {
                  ...p,
                  quantity:
                    p.quantity + 1,
                }

              : p
          );

      } else {

        newOrder = [
          ...currentOrder,
          {
            ...product,
            quantity: 1,
          },
        ];

      }

      return {
        ...prev,
        [activeTab]: newOrder,
      };

    });

  };

  const filteredProducts =
  products.filter((product) => {

    const matchCategory =
      !selectedCategory ||
      product.category?.slug ===
        selectedCategory;

    const matchSearch =
      product.name
        ?.toLowerCase()
        .includes(
          search.toLowerCase()
        );

    return (
      matchCategory &&
      matchSearch
    );

  });

  const currentOrder =
    orders[activeTab] || [];

 const total =
  currentOrder.reduce(

    (sum, item) =>

      sum +
      (
        item.price || 0
      ) *
      item.quantity,

    0
  );

  const increaseQuantity = (item) => {

    if (isTabCompleted) return;

    if (item.quantity >= getAvailableStock(item, item.selectedSize)) {
      toast.error("Sản phẩm không đủ số lượng tồn kho");
      return;
    }

    setOrders((prev) => ({

      ...prev,

      [activeTab]:
        prev[activeTab].map((p) =>

          p._id === item._id &&
          p.selectedSize === item.selectedSize

            ? {
                ...p,
                quantity: p.quantity + 1,
              }

            : p
        ),

    }));

  };

  const decreaseQuantity = (item) => {

    if (isTabCompleted) return;

    setOrders((prev) => ({

      ...prev,

      [activeTab]:
        prev[activeTab]
          .map((p) =>

            p._id === item._id &&
            p.selectedSize === item.selectedSize

              ? {
                  ...p,
                  quantity:
                    p.quantity - 1,
                }

              : p
          )

          .filter(
            (p) => p.quantity > 0
          ),

    }));

  };

  const removeProduct = (item) => {

    if (isTabCompleted) return;

    setOrders((prev) => ({

      ...prev,

      [activeTab]:
        prev[activeTab].filter(

          (p) => !(
            p._id === item._id &&
            p.selectedSize === item.selectedSize
          )

        ),

    }));

  };

  return (
    <div className="pos-container">

      <AddPos
        products={filteredProducts}
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={
          setSelectedCategory
        }
        onAddProduct={
          handleAddProduct
        }
      />

      <div className="order-section">

        <h3>
          {currentTab
            ? `Đơn: ${currentTab.name}`
            : "Chưa chọn đơn"}
        </h3>

        <div className="order-list">

          {currentOrder.length ===
          0 ? (
            <p>
              Chưa có sản phẩm
            </p>
          ) : (
            currentOrder.map(
              (item) => (
               <div
                key={
                  item._id +
                  item.selectedSize
                }
                className="order-item"
              >

                <img
                  src={item.image}
                  alt=""
                />

                <div className="info">

                  <p>

                    {item.name}

                    {item.selectedSize && (
                      <span>
                        {" "}
                        ({item.selectedSize})
                      </span>
                    )}

                  </p>

                  <span>
                    {(item.price || 0)
                      .toLocaleString()}
                    đ
                  </span>

                  <div className="qty-control">

                    <button
                      disabled={isTabCompleted}
                      onClick={() =>
                        decreaseQuantity(item)
                      }
                    >
                      -
                    </button>

                    <span>
                      {item.quantity}
                    </span>

                    <button
                      disabled={isTabCompleted}
                      onClick={() =>
                        increaseQuantity(item)
                      }
                    >
                      +
                    </button>

                  </div>

                </div>

                <div className="item-right">

                  <strong>
                    {(
                      (item.price || 0) *
                      item.quantity
                    ).toLocaleString()}
                    đ
                  </strong>

                  <button
                    className="remove-btn"
                    disabled={isTabCompleted}
                    onClick={() =>
                      removeProduct(item)
                    }
                  >
                    ✕
                  </button>

                </div>

              </div>
              )
            )
          )}

        </div>

        <div className="order-summary">

          <div>
            <span>Tổng tiền</span>

            <span>
              {total.toLocaleString()}
              đ
            </span>
          </div>

          <button
            className="checkout-btn"
            onClick={posOrderId && !isOrderCompleted ? handleCompleteOrder : handleCheckout}
            disabled={isSubmitting || isCompletingOrder || isOrderCompleted}
          >
            {isSubmitting
              ? "ĐANG XỬ LÝ..."
              : isCompletingOrder
                ? "ĐANG HOÀN TẤT..."
                : isOrderCompleted
                  ? "ĐÃ HOÀN TẤT ĐƠN HÀNG"
                  : posOrderId
                    ? "HOÀN TẤT ĐƠN HÀNG"
                    : "THANH TOÁN"}
          </button>

        </div>

      </div>

    {isPaymentModalOpen && (
      <div className="pos-momo-overlay" role="dialog" aria-modal="true">
        <div className="pos-momo-modal">
          <button
            type="button"
            className="pos-momo-close"
            aria-label="Đóng phương thức thanh toán"
            onClick={() => setIsPaymentModalOpen(false)}
          >
            ×
          </button>

          <h3>Chọn phương thức thanh toán</h3>

          {!selectedPaymentMethod ? (
            <div className="pos-payment-methods">
              <button type="button" onClick={() => setSelectedPaymentMethod("cod")}>
                Tiền mặt
              </button>
              <button type="button" onClick={() => setSelectedPaymentMethod("momo")}>
                Thanh toán qua MoMo
              </button>
            </div>
          ) : selectedPaymentMethod === "cod" ? (
            <>
              <p>Số tiền cần thu từ khách:</p>
              <strong className="pos-cash-total">{total.toLocaleString()}đ</strong>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => createPosOrder("cod")}
              >
                {isSubmitting ? "ĐANG XỬ LÝ..." : "XÁC NHẬN ĐÃ NHẬN TIỀN"}
              </button>
            </>
          ) : (
            <>
              <p>Đang chuẩn bị mã QR MoMo...</p>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => createPosOrder("momo")}
              >
                {isSubmitting ? "ĐANG TẠO QR..." : "HIỂN THỊ MÃ QR"}
              </button>
            </>
          )}
        </div>
      </div>
    )}

    {momoPayment && (

      <div className="pos-momo-overlay" role="dialog" aria-modal="true">

        <div className="pos-momo-modal">

          <button
            type="button"
            className="pos-momo-close"
            aria-label="Đóng mã QR MoMo"
            onClick={() => setMomoPayment(null)}
          >
            ×
          </button>

          <h3>Thanh toán qua MoMo</h3>

          <p>Quét mã QR để hoàn tất đơn hàng.</p>

          {momoQrImage ? (
            <img className="pos-momo-qr" src={momoQrImage} alt="Mã QR thanh toán MoMo" />
          ) : (
            <p>MoMo không trả về mã QR cho giao dịch này.</p>
          )}

          {momoPayment.payUrl && (
            <a href={momoPayment.payUrl} target="_blank" rel="noreferrer">
              Mở trang thanh toán MoMo
            </a>
          )}

          <button
            type="button"
            disabled={!isPaymentConfirmed || isCompletingOrder}
            onClick={handleCompleteOrder}
          >
            {isCompletingOrder
              ? "ĐANG HOÀN TẤT..."
              : isPaymentConfirmed
                ? "Hoàn tất đơn hàng"
                : "Chờ MoMo xác nhận..."}
          </button>

        </div>

      </div>

    )}

    {showSizeModal && selectedPizza && (

      <div className="size-modal-overlay">

        <div className="size-modal">

          <h3>
            Chọn size cho
            {" "}
            {selectedPizza.name}
          </h3>

          {selectedPizza.sizes.map((size) => (

            <button
              key={size.size}
              className="size-option"
              disabled={size.stock < 1}
              onClick={() =>
                handleSelectSize(size)
              }
            >
              {size.size}
              {" - "}
              {size.price.toLocaleString()}
              đ{size.stock < 1 ? " (Hết hàng)" : ""}
            </button>

          ))}

          <button
            className="close-modal"
            onClick={() => {
              setShowSizeModal(false);
              setSelectedPizza(null);
            }}
          >
            Hủy
          </button>

        </div>

      </div>

    )}
    </div>
  );

}

export default Pos;