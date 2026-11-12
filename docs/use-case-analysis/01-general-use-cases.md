# Danh mục Use Case tổng quát

Đã xác định 29 UC từ source. UC27 bổ sung cho màn hình/API xem và retry tiêu thụ nguyên liệu theo đơn; đối chiếu sâu giao diện lịch sử đơn hàng phát hiện thêm UC28 mua lại và UC29 sửa thông tin đơn pending.

| Mã | Tên đầy đủ | Nhóm | Actor | Tình trạng | Căn cứ |
|---|---|---|---|---|---|
| UC01 | Tạo tài khoản khách hàng | Tài khoản và xác thực | Khách hàng, Dịch vụ email SMTP (Gmail) | Đã xác nhận | [`server/src/routes/authRoute.js`](../../server/src/routes/authRoute.js) |
| UC02 | Đăng nhập và đăng xuất | Tài khoản và xác thực | Khách hàng, Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/authRoute.js`](../../server/src/routes/authRoute.js) |
| UC03 | Khôi phục mật khẩu | Tài khoản và xác thực | Khách hàng, Nhân viên, Quản lý, Admin, Dịch vụ email SMTP (Gmail) | Đã xác nhận | [`server/src/routes/authRoute.js`](../../server/src/routes/authRoute.js) |
| UC04 | Xác minh OTP email | Tài khoản và xác thực | Khách hàng, Nhân viên, Quản lý, Admin, Dịch vụ email SMTP (Gmail) | Đã xác nhận | [`server/src/routes/authRoute.js`](../../server/src/routes/authRoute.js) |
| UC05 | Xem hồ sơ và đổi mật khẩu cá nhân | Tài khoản và xác thực | Khách hàng | UI đã xác nhận; API cập nhật hồ sơ chưa thấy giao diện gọi | [`server/src/routes/authRoute.js`](../../server/src/routes/authRoute.js) |
| UC06 | Quản lý địa chỉ giao hàng đã lưu | Bán hàng trực tuyến | Khách hàng, Dịch vụ Photon Geocoding | Đã xác nhận | [`server/src/routes/addressRoute.js`](../../server/src/routes/addressRoute.js) |
| UC07 | Tra cứu thực đơn và khuyến mãi | Bán hàng trực tuyến | Khách hàng | Đã xác nhận | [`server/src/routes/productRoute.js`](../../server/src/routes/productRoute.js) |
| UC08 | Quản lý giỏ hàng | Bán hàng trực tuyến | Khách hàng | Đã xác nhận | [`server/src/routes/cartRoute.js`](../../server/src/routes/cartRoute.js) |
| UC09 | Tính phí giao hàng | Bán hàng trực tuyến | Khách hàng, Photon Geocoding, OSRM Routing | Đã xác nhận | [`server/src/routes/deliveryRoute.js`](../../server/src/routes/deliveryRoute.js) |
| UC10 | Đặt hàng trực tuyến | Bán hàng trực tuyến | Khách hàng, Photon Geocoding, OSRM Routing, Cổng thanh toán MoMo | Đã xác nhận | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC11 | Thanh toán qua MoMo | Thanh toán | Khách hàng, Nhân viên, Quản lý, Admin, Cổng thanh toán MoMo | Đã xác nhận | [`server/src/services/momoService.js`](../../server/src/services/momoService.js) |
| UC12 | Theo dõi đơn hàng của tôi | Bán hàng trực tuyến | Khách hàng | Đã xác nhận | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC13 | Hủy đơn hàng của tôi | Bán hàng trực tuyến | Khách hàng | Đã xác nhận | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC14 | Xử lý đơn hàng cửa hàng | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC15 | Tạo đơn bán tại POS | Vận hành cửa hàng | Nhân viên, Quản lý, Admin, Cổng thanh toán MoMo | Đã xác nhận | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC16 | Tra cứu đơn POS và xem tổng hợp sổ quỹ | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Triển khai một phần | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |
| UC17 | Xem dashboard và báo cáo bán hàng | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/dashboardRoute.js`](../../server/src/routes/dashboardRoute.js) |
| UC18 | Xem tồn kho và lịch sử giao dịch | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/inventoryRoute.js`](../../server/src/routes/inventoryRoute.js) |
| UC19 | Ghi nhận giao dịch kho | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/inventoryRoute.js`](../../server/src/routes/inventoryRoute.js) |
| UC20 | Quản lý phiếu nhập kho | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/stockReceiptRoute.js`](../../server/src/routes/stockReceiptRoute.js) |
| UC21 | Quản lý dữ liệu kho | Vận hành cửa hàng | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/inventoryRoute.js`](../../server/src/routes/inventoryRoute.js) |
| UC22 | Quản lý sản phẩm, danh mục và khuyến mãi | Quản trị danh mục | Nhân viên, Quản lý, Admin | Backend xác nhận; UI CRUD danh mục cần xác minh | [`server/src/routes/productRoute.js`](../../server/src/routes/productRoute.js) |
| UC23 | Quản lý nhân viên | Quản trị hệ thống | Quản lý, Admin | Đã xác nhận | [`server/src/routes/employeeRoute.js`](../../server/src/routes/employeeRoute.js) |
| UC24 | Gán vai trò nhân viên | Quản trị hệ thống | Admin | Đã xác nhận | [`server/src/routes/employeeRoute.js`](../../server/src/routes/employeeRoute.js) |
| UC25 | Quản lý tài khoản người dùng | Quản trị hệ thống | Admin | Đã xác nhận | [`server/src/routes/accountRoute.js`](../../server/src/routes/accountRoute.js) |
| UC26 | Cấu hình giao hàng cửa hàng | Quản trị hệ thống | Admin, Dịch vụ Photon Geocoding | Đã xác nhận | [`server/src/routes/deliveryRoute.js`](../../server/src/routes/deliveryRoute.js) |
| UC27 | Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn | Vận hành kho | Nhân viên, Quản lý, Admin | Đã xác nhận | [`server/src/routes/consumptionRoute.js`](../../server/src/routes/consumptionRoute.js) |
| UC28 | Mua lại đơn hàng | Bán hàng trực tuyến | Khách hàng | Đã xác nhận; thêm lại các sản phẩm còn tham chiếu vào giỏ, không tạo order trực tiếp | [`client/src/pages/MyOrders.jsx`](../../client/src/pages/MyOrders.jsx) |
| UC29 | Sửa thông tin đơn hàng của tôi | Bán hàng trực tuyến | Khách hàng, Photon Geocoding, OSRM Routing | Đã xác nhận; owner chỉ được sửa khi đơn pending và đổi địa chỉ gọi dịch vụ định vị/tuyến đường | [`server/src/routes/orderRoute.js`](../../server/src/routes/orderRoute.js) |

Mỗi Use Case có một đặc tả trong `specifications/` và một diagram trong `plantuml/`.
