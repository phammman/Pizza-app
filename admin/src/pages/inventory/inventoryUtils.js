// Hằng số + helper dùng chung cho module Kho nguyên liệu
// (khớp với INGREDIENT_CATEGORIES / INGREDIENT_UNITS ở server/src/models/ingredientModel.js)

export const CATEGORY_LABEL = {
  dough: "Bột & bánh",
  cheese: "Phô mai & sữa",
  meat: "Thịt & hải sản",
  vegetable: "Rau củ & trái cây",
  sauce: "Sốt & gia vị",
  drink: "Đồ uống",
  packaging: "Bao bì & dụng cụ",
  other: "Khác",
};

export const CATEGORY_COLOR = {
  dough: "#f59e0b",
  cheese: "#eab308",
  meat: "#ef4444",
  vegetable: "#22c55e",
  sauce: "#f97316",
  drink: "#3b82f6",
  packaging: "#8b5cf6",
  other: "#94a3b8",
};

export const UNITS = [
  "kg", "g", "lít", "ml", "cái", "gói", "hộp", "chai", "lon", "thùng", "túi",
];

export const STATUS_LABEL = {
  in_stock: "Còn hàng",
  low_stock: "Sắp hết",
  out_of_stock: "Hết hàng",
};

export const TYPE_LABEL = {
  import: "Nhập kho",
  export: "Xuất kho",
  adjust: "Điều chỉnh",
};

// Lý do gợi ý theo loại giao dịch
export const REASONS = {
  import: ["Nhập hàng từ nhà cung cấp", "Tồn đầu kỳ", "Nhập bù / trả lại hàng"],
  export: [
    "Sử dụng sản xuất",
    "Hao hụt / hư hỏng",
    "Hết hạn sử dụng",
    "Trả hàng nhà cung cấp",
  ],
  adjust: ["Kiểm kê kho", "Sửa sai sót nhập liệu"],
};

export const fmtQty = (n) =>
  Number(n || 0).toLocaleString("vi-VN", { maximumFractionDigits: 3 });

export const fmtMoney = (n) =>
  `${Math.round(Number(n) || 0).toLocaleString("vi-VN")}đ`;

export const fmtDateTime = (d) =>
  d
    ? new Date(d).toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export const errMsg = (error, fallback = "Có lỗi xảy ra") =>
  error?.response?.data?.message || fallback;

// ===== Phiếu nhập kho / nhà cung cấp =====

export const RECEIPT_STATUS_LABEL = {
  draft: "Nháp",
  processing: "Đang xử lý",
  confirmed: "Đã nhập kho",
  cancelled: "Đã hủy",
};

const VN_TZ = "Asia/Ho_Chi_Minh";

// dd/mm/yyyy theo giờ Việt Nam
export const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("vi-VN", { timeZone: VN_TZ }) : "—";

// yyyy-mm-dd (dùng cho <input type="date">) theo giờ Việt Nam
export const toInputDate = (d) =>
  d ? new Date(d).toLocaleDateString("sv-SE", { timeZone: VN_TZ }) : "";

export const todayInput = () => toInputDate(new Date());

// Cảnh báo hạn sử dụng: đã hết hạn / sắp hết hạn trong 30 ngày
export function expiryInfo(d) {
  if (!d) return null;
  const days = Math.round((Date.parse(toInputDate(d)) - Date.parse(todayInput())) / 86400000);
  if (days < 0) return { level: "expired", text: "Đã hết hạn" };
  if (days <= 30) return { level: "soon", text: `Còn ${days} ngày` };
  return null;
}

export const newRequestId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
