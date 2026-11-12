# Báo cáo kiểm tra tính đầy đủ

| Mã | Use Case | Phân rã | Actor | Quan hệ | PlantUML | Source | Kết quả |
|---|---|---|---|---|---|---|---|
| UC01 | Tạo tài khoản khách hàng | Có (3) | Có | Có | Có | Có | Đã xác nhận |
| UC02 | Đăng nhập và đăng xuất | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC03 | Khôi phục mật khẩu | Có (3) | Có | Có | Có | Có | Đã xác nhận |
| UC04 | Xác minh OTP email | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC05 | Xem hồ sơ và đổi mật khẩu cá nhân | Có (2) | Có | Đã xem xét | Có | Có | UI đã xác nhận; API cập nhật hồ sơ chưa thấy giao diện gọi |
| UC06 | Quản lý địa chỉ giao hàng đã lưu | Có (4) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC07 | Tra cứu thực đơn và khuyến mãi | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC08 | Quản lý giỏ hàng | Có (4) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC09 | Tính phí giao hàng | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC10 | Đặt hàng trực tuyến | Có (4) | Có | Có | Có | Có | Đã xác nhận |
| UC11 | Thanh toán qua MoMo | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC12 | Theo dõi đơn hàng của tôi | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC13 | Hủy đơn hàng của tôi | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC14 | Xử lý đơn hàng cửa hàng | Có (4) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC15 | Tạo đơn bán tại POS | Có (3) | Có | Có | Có | Có | Đã xác nhận |
| UC16 | Tra cứu đơn POS và xem tổng hợp sổ quỹ | Có (2) | Có | Đã xem xét | Có | Có | Triển khai một phần |
| UC17 | Xem dashboard và báo cáo bán hàng | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC18 | Xem tồn kho và lịch sử giao dịch | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC19 | Ghi nhận giao dịch kho | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC20 | Quản lý phiếu nhập kho | Có (4) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC21 | Quản lý dữ liệu kho | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC22 | Quản lý sản phẩm, danh mục và khuyến mãi | Có (4) | Có | Đã xem xét | Có | Có | Backend xác nhận; UI CRUD danh mục cần xác minh |
| UC23 | Quản lý nhân viên | Có (5) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC24 | Gán vai trò nhân viên | Có (2) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC25 | Quản lý tài khoản người dùng | Có (4) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC26 | Cấu hình giao hàng cửa hàng | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC27 | Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn | Có (3) | Có | Đã xem xét | Có | Có | Đã xác nhận |
| UC28 | Mua lại đơn hàng | Có (1) | Có | Không cần include/extend | Có | Có | Đã xác nhận UI/API; add-to-cart tuần tự có thể thành công một phần |
| UC29 | Sửa thông tin đơn hàng của tôi | Có (1) | Có | Không cần include/extend | Có | Có | Đã xác nhận; chỉ owner và đơn pending |

## Validation

- General use cases: 29; detail diagrams: 29; specifications: 29.
- PlantUML files: 30 total (29 detail diagrams plus one system overview).
- Tất cả diagram được tạo với một cặp `@startuml` / `@enduml`.
- Association/relationship aliases phát sinh từ actor/use-case đã khai báo.
- Mũi tên include/extend khớp `05-uml-relationships.md`.
- Không có PlantUML CLI/JAR được phát hiện; chỉ kiểm tra cú pháp tĩnh, cần render bằng extension PlantUML.

## Cần xác minh thêm

- CRUD danh mục có backend nhưng UI đầy đủ cần kiểm tra thủ công.
- UC16 sổ quỹ POS một phần; các khoản khác doanh thu hiện là giá trị 0 trong UI.
- UC05 có API backend cập nhật hồ sơ, nhưng chưa thấy frontend gọi; biểu đồ chỉ thể hiện xem hồ sơ và đổi mật khẩu đang có giao diện.
- UC12 thông báo realtime được xác nhận qua các listener sự kiện trong `client/src/App.jsx` và sự kiện phát từ `server/src/routes/orderRoute.js`.
- Rà soát sâu `client/src/pages/MyOrders.jsx` xác nhận thêm UC28 mua lại và UC29 sửa đơn pending; tổng danh mục được cập nhật lên 29.
- Phí giao hàng gọi OSRM Routing bên cạnh Photon Geocoding; actor và association được cập nhật ở tổng quan.
- Không kiểm thử kết nối MoMo/SMTP/Photon vì cần cấu hình/dịch vụ.
- Frontend permission guard không thay thế authorization backend.
