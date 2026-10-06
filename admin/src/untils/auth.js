// =============================
// PHÂN QUYỀN (admin panel)
// 3 vai trò truy cập admin: admin, manager (quản trị viên), staff (nhân viên)
// =============================

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export function getRole() {
  return getCurrentUser()?.role || null;
}

export const ROLE_LABEL = {
  admin: "Admin",
  manager: "Quản trị viên",
  staff: "Nhân viên",
};

// Các trang mà mỗi role KHÔNG được truy cập
// (dùng path bắt đầu bằng để so khớp, ví dụ "/account" chặn cả "/account/x")
const RESTRICTED_PATHS = {
  admin: [],
  manager: ["/account", "/permissions"],
  staff: ["/account", "/permissions", "/staff", "/addStaff", "/editStaff"],
};

export function canAccessPath(role, path) {
  const restricted = RESTRICTED_PATHS[role] || [];
  return !restricted.some((p) => path.startsWith(p));
}

// Sản phẩm & khuyến mãi: staff chỉ được xem, không được thêm/sửa/xóa
export function canEditCatalog(role) {
  return role === "admin" || role === "manager";
}

// Quản lý nhân viên (CRUD) - admin & manager
export function canManageEmployees(role) {
  return role === "admin" || role === "manager";
}

// Phân quyền (đổi role) - chỉ admin
export function canManagePermissions(role) {
  return role === "admin";
}

// Quản lý tài khoản (trang tự sửa thông tin cá nhân trong admin panel) - chỉ admin
export function canManageAccount(role) {
  return role === "admin";
}

// Kho nguyên liệu: xem + nhập/xuất kho - admin, manager, staff
export function canOperateInventory(role) {
  return role === "admin" || role === "manager" || role === "staff";
}

// Kho nguyên liệu: thêm/sửa/khóa nguyên liệu, điều chỉnh tồn - admin & manager
export function canManageInventory(role) {
  return role === "admin" || role === "manager";
}
