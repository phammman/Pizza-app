import { toast } from "react-toastify";
import api from "../../services/api";
import { errMsg } from "./inventoryUtils";
import { confirmAction, promptText } from "../../services/notifications";

// Xác nhận nhập kho 1 phiếu. Trả về true nếu dữ liệu có thể đã thay đổi (cần tải lại).
export async function confirmReceiptFlow(receipt, itemCount) {
  const confirmed = await confirmAction({
    title: `Xác nhận nhập kho ${receipt.code}?`,
    message: `Tồn kho của ${itemCount ?? receipt.itemCount ?? receipt.items?.length ?? ""} nguyên liệu sẽ được cộng ngay. Phiếu đã nhập kho không thể sửa hoặc hủy.`,
    type: "question",
    confirmText: "Xác nhận nhập kho",
    cancelText: "Quay lại",
  });
  if (!confirmed) return false;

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
  const result = await promptText({
    title: `Hủy phiếu ${receipt.code}?`,
    inputLabel: "Lý do hủy (không bắt buộc)",
    type: "warning",
    confirmText: "Hủy phiếu",
    cancelText: "Quay lại",
  });
  if (!result.isConfirmed) return false;

  try {
    const res = await api.post(`/stock-receipts/${receipt._id}/cancel`, { reason: result.value });
    toast.success(res.data.message);
  } catch (e) {
    toast.error(errMsg(e, "Không thể hủy phiếu"));
  }
  return true;
}
