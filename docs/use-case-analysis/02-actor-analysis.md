# Actor và quyền truy cập

## Actor người dùng

| Actor | Role/model | Quyền xác nhận | Backend enforcement | Frontend evidence |
|---|---|---|---|---|
| Khách hàng | `user` (default) | Đăng ký/đăng nhập, hồ sơ/địa chỉ, catalog, giỏ, checkout, đơn cá nhân. | `verifyToken`, kiểm tra owner; catalog GET public. | `client/src/App.jsx`, trang mua hàng/hồ sơ. |
| Nhân viên | `staff` | Đơn, POS, báo cáo, xem kho, nhập/xuất; không adjust stock, quản lý staff, role, account. | `requireRole` ở order/dashboard/inventory; admin account router bị chặn. | `admin/src/App.jsx`, `RequireRole.jsx`. |
| Quản lý | `manager` | Vận hành + quản lý sản phẩm/kho/nhân viên; không gán role; hạn chế với manager khác. | `requireRole(admin,manager)` và kiểm tra mục tiêu employee. | `AdminLayout.jsx`, `RequireRole.jsx`. |
| Admin | `admin` | Quản lý nhân viên/role/accounts/delivery settings và vận hành. | `requireAdmin`/`requireRole(admin)` tại routes. | `Permissions.jsx`, `Account.jsx`, `DeliverySettings.jsx`. |

## Actor ngoài

| Actor | Tương tác | Bằng chứng |
|---|---|---|
| SMTP Gmail | Gửi OTP đăng ký/khôi phục. | `server/src/services/mailService.js`; auth routes. |
| Photon Geocoding | Tìm/chuẩn hóa địa chỉ. | `server/src/services/geocodingService.js`; address/delivery routes. |
| OSRM Routing | Tính tuyến đường bộ và khoảng cách để báo giá giao hàng. | `server/src/services/deliveryService.js`; được gọi trong quote và luồng cập nhật địa chỉ đơn. |
| MoMo | Khởi tạo giao dịch và gửi IPN. | `server/src/services/momoService.js`; order routes. |

MongoDB là persistence, không phải Actor nghiệp vụ. Socket.IO là kênh nội bộ realtime. Chưa thấy tích hợp hãng vận chuyển.

## Actor Generalization

Role là enum độc lập trong `server/src/models/userModel.js`; middleware cấp quyền theo danh sách role. Không có căn cứ kế thừa UML giữa các role.
