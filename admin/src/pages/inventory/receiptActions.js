import { toast } from "react-toastify";
import Swal from "sweetalert2";
import api from "../../services/api";
import { errMsg } from "./inventoryUtils";

// Xác nhận nhập kho 1 phiếu. Trả về true nếu dữ liệu có thể đã thay đổi (cần tải lại).
export async function confirmReceiptFlow(receipt, itemCount) {
  const r = await Swal.fire({
    title: `Xác nhận nhập kho ${receipt.code}?`,
    html: `Tồn kho của <b>${itemCount ?? receipt.itemCount ?? receipt.items?.length ?? ""} nguyên liệu</b> sẽ được cộng ngay.<br/>Phiếu đã nhập kho <b>không thể sửa hoặc hủy</b>.`,
    icon: "question",
    showCancelButton: true,
    confirmButtonColor: "#16a34a",
    cancelButtonColor: "#6b7280",
    confirmButtonText: "Xác nhận nhập kho",
    cancelButtonText: "Quay lại",
    reverseButtons: true,
  });
  if (!r.isConfirmed) return false;

  try {
    const res = await api.post(`/stock-receipts/${receipt._id}/confirm`);
    toast.success(res.data.message);
  } catch (e) {
    toast.error(errMsg(e, "Không thể xác nhận phiếu nhập"));
  }
  return true; // dù lỗi cũng tải lại để thấy trạng thái thật
}

// Hủy phiếu nháp (không ảnh hưởng tồn kho)
export async function cancelReceiptFlow(receipt) {
  const r = await Swal.fire({
    title: `Hủy phiếu ${receipt.code}?`,
    input: "text",
    inputLabel: "Lý do hủy (không bắt buộc)",
    inputAttributes: { maxlength: 300 },
    icon: "warning",
    showCancelButton: true,
    confirmButtonColor: "#e53935",
    cancelButtonColor: "#6b7280",
    confirmButtonText: "Hủy phiếu",
    cancelButtonText: "Quay lại",
    reverseButtons: true,
  });
  if (!r.isConfirmed) return false;

  try {
    const res = await api.post(`/stock-receipts/${receipt._id}/cancel`, { reason: r.value || "" });
    toast.success(res.data.message);
  } catch (e) {
    toast.error(errMsg(e, "Không thể hủy phiếu"));
  }
  return true;
}
