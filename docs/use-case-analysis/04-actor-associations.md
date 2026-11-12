# Association Actor – Use Case

Mỗi actor nối riêng với các UC tổng quát dưới đây. Biểu đồ chi tiết đặc tả association tới từng UC con.

| Actor | Use Case được nối trực tiếp |
|---|---|
| Khách hàng | UC01 — Tạo tài khoản khách hàng; UC02 — Đăng nhập và đăng xuất; UC03 — Khôi phục mật khẩu; UC04 — Xác minh OTP email; UC05 — Xem hồ sơ và đổi mật khẩu cá nhân; UC06 — Quản lý địa chỉ giao hàng đã lưu; UC07 — Tra cứu thực đơn và khuyến mãi; UC08 — Quản lý giỏ hàng; UC09 — Tính phí giao hàng; UC10 — Đặt hàng trực tuyến; UC11 — Thanh toán qua MoMo; UC12 — Theo dõi đơn hàng của tôi; UC13 — Hủy đơn hàng của tôi; UC28 — Mua lại đơn hàng; UC29 — Sửa thông tin đơn hàng của tôi |
| Nhân viên | UC02 — Đăng nhập và đăng xuất; UC03 — Khôi phục mật khẩu; UC04 — Xác minh OTP email; UC11 — Thanh toán qua MoMo; UC14 — Xử lý đơn hàng cửa hàng; UC15 — Tạo đơn bán tại POS; UC16 — Tra cứu đơn POS và xem tổng hợp sổ quỹ; UC17 — Xem dashboard và báo cáo bán hàng; UC18 — Xem tồn kho và lịch sử giao dịch; UC19 — Ghi nhận giao dịch kho; UC20 — Quản lý phiếu nhập kho; UC21 — Quản lý dữ liệu kho; UC22 — Quản lý sản phẩm, danh mục và khuyến mãi; UC27 — Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn |
| Quản lý | UC02 — Đăng nhập và đăng xuất; UC03 — Khôi phục mật khẩu; UC04 — Xác minh OTP email; UC11 — Thanh toán qua MoMo; UC14 — Xử lý đơn hàng cửa hàng; UC15 — Tạo đơn bán tại POS; UC16 — Tra cứu đơn POS và xem tổng hợp sổ quỹ; UC17 — Xem dashboard và báo cáo bán hàng; UC18 — Xem tồn kho và lịch sử giao dịch; UC19 — Ghi nhận giao dịch kho; UC20 — Quản lý phiếu nhập kho; UC21 — Quản lý dữ liệu kho; UC22 — Quản lý sản phẩm, danh mục và khuyến mãi; UC23 — Quản lý nhân viên; UC27 — Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn |
| Admin | UC02 — Đăng nhập và đăng xuất; UC03 — Khôi phục mật khẩu; UC04 — Xác minh OTP email; UC11 — Thanh toán qua MoMo; UC14 — Xử lý đơn hàng cửa hàng; UC15 — Tạo đơn bán tại POS; UC16 — Tra cứu đơn POS và xem tổng hợp sổ quỹ; UC17 — Xem dashboard và báo cáo bán hàng; UC18 — Xem tồn kho và lịch sử giao dịch; UC19 — Ghi nhận giao dịch kho; UC20 — Quản lý phiếu nhập kho; UC21 — Quản lý dữ liệu kho; UC22 — Quản lý sản phẩm, danh mục và khuyến mãi; UC23 — Quản lý nhân viên; UC24 — Gán vai trò nhân viên; UC25 — Quản lý tài khoản người dùng; UC26 — Cấu hình giao hàng cửa hàng; UC27 — Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn |
| Dịch vụ email SMTP (Gmail) | UC01 — Tạo tài khoản khách hàng; UC03 — Khôi phục mật khẩu; UC04 — Xác minh OTP email |
| Dịch vụ Photon Geocoding | UC06 — Quản lý địa chỉ giao hàng đã lưu; UC09 — Tính phí giao hàng; UC10 — Đặt hàng trực tuyến; UC26 — Cấu hình giao hàng cửa hàng; UC29 — Sửa thông tin đơn hàng của tôi (khi đổi địa chỉ) |
| Dịch vụ OSRM Routing | UC09 — Tính phí giao hàng; UC10 — Đặt hàng trực tuyến; UC29 — Sửa thông tin đơn hàng của tôi (khi đổi địa chỉ) |
| Cổng thanh toán MoMo | UC10 — Đặt hàng trực tuyến; UC11 — Thanh toán qua MoMo; UC15 — Tạo đơn bán tại POS |

Association là đường liền, không cần mũi tên. Role-specific no-access is represented by omitting the association; notes mark partial/read-only access.
