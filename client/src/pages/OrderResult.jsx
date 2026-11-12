import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../services/api";

export default function OrderResult() {
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(orderId && localStorage.getItem("token")));
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!orderId || !localStorage.getItem("token")) {
      return undefined;
    }

    let active = true;
    api.get(`/orders/${encodeURIComponent(orderId)}`)
      .then((response) => {
        if (active) setOrder(response.data.data);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || "Không thể kiểm tra trạng thái đơn hàng.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderId, refreshCount]);

  const paymentMessage = !localStorage.getItem("token")
    ? "Đăng nhập để kiểm tra trạng thái thanh toán đã được máy chủ xác nhận."
    : loading
      ? "Đang kiểm tra trạng thái đơn hàng..."
      : error
        ? error
        : order?.paymentStatus === "paid"
          ? "Thanh toán đã được máy chủ xác nhận."
          : order?.paymentStatus === "failed"
            ? "Máy chủ ghi nhận giao dịch thanh toán thất bại."
            : order
              ? "Chưa nhận được xác nhận thanh toán. Trạng thái sẽ được cập nhật khi máy chủ nhận xác nhận từ MoMo."
              : "Không có thông tin đơn hàng để kiểm tra.";

  return (
    <main className="order-result-page">
      <section className="order-result-card" aria-live="polite">
        <h1>Kết quả thanh toán MoMo</h1>
        <p>{paymentMessage}</p>
        {order?._id && <p>Mã đơn hàng: #{order._id}</p>}
        <p>
          Thông tin quay về từ MoMo không tự xác nhận thanh toán. Trạng thái hiển thị ở đây được đọc từ đơn hàng trên máy chủ.
        </p>
        {orderId && localStorage.getItem("token") && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setError("");
              setLoading(true);
              setRefreshCount((count) => count + 1);
            }}
          >
            Kiểm tra lại trạng thái
          </button>
        )}
        <Link to="/my-orders">Xem lịch sử đơn hàng</Link>
      </section>
    </main>
  );
}
