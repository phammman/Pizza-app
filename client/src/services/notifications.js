import Swal from "sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";
import "../style/notification-modal.css";

const TYPES = {
  success: { title: "Thành công", color: "#16a36a" },
  error: { title: "Đã xảy ra lỗi", color: "#dc4c4c" },
  warning: { title: "Vui lòng kiểm tra", color: "#d99120" },
  info: { title: "Thông tin", color: "#3478d4" },
  question: { title: "Xác nhận", color: "#3478d4" },
};

const sharedOptions = {
  buttonsStyling: false,
  heightAuto: false,
  showClass: { popup: "manax-modal-show" },
  hideClass: { popup: "manax-modal-hide" },
  customClass: {
    popup: "manax-modal-popup",
    icon: "manax-modal-icon",
    title: "manax-modal-title",
    htmlContainer: "manax-modal-message",
    actions: "manax-modal-actions",
    confirmButton: "manax-modal-confirm",
    cancelButton: "manax-modal-cancel",
    input: "manax-modal-input",
  },
};

export function showNotice(message, { type = "info", title } = {}) {
  const appearance = TYPES[type] || TYPES.info;

  return Swal.fire({
    ...sharedOptions,
    icon: type in TYPES ? type : "info",
    iconColor: appearance.color,
    title: title || appearance.title,
    text: String(message ?? ""),
    confirmButtonText: "Đã hiểu",
  });
}

export async function confirmAction({
  title,
  message,
  confirmText = "Đồng ý",
  cancelText = "Hủy bỏ",
  type = "warning",
}) {
  const appearance = TYPES[type] || TYPES.warning;
  const result = await Swal.fire({
    ...sharedOptions,
    icon: type in TYPES ? type : "warning",
    iconColor: appearance.color,
    title: title || appearance.title,
    text: String(message ?? ""),
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    reverseButtons: true,
    focusCancel: true,
  });

  return result.isConfirmed;
}

export async function promptText({
  title,
  message = "",
  inputLabel,
  confirmText = "Đồng ý",
  cancelText = "Hủy bỏ",
  type = "question",
  maxLength = 300,
}) {
  const appearance = TYPES[type] || TYPES.question;
  const result = await Swal.fire({
    ...sharedOptions,
    icon: type in TYPES ? type : "question",
    iconColor: appearance.color,
    title: title || appearance.title,
    text: String(message),
    input: "text",
    inputLabel,
    inputAttributes: { maxlength: maxLength },
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: cancelText,
    reverseButtons: true,
    focusCancel: true,
  });

  return {
    isConfirmed: result.isConfirmed,
    value: result.value || "",
  };
}
