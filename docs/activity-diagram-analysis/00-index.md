# Manax — dữ liệu phân tích Activity Diagram

## Phạm vi khảo sát

Danh mục trước có 27 Use Case. Đối chiếu bổ sung `MyOrders.jsx` phát hiện hai chức năng độc lập đã được giao diện gọi API nhưng chưa có trong danh mục: **mua lại đơn** và **sửa thông tin đơn đang chờ**. Baseline Activity Diagram vì vậy được cập nhật thành 29 chức năng; xem UC28–UC29 trong tệp bán hàng trực tuyến. Các tệp mô tả Activity, swimlane, điều kiện, hướng luồng và dữ liệu để có thể tự dựng biểu đồ; chúng không thay thế source code hoặc khẳng định mọi API đều có giao diện người dùng.

| Mã | Chức năng | Nhóm | Trạng thái khi mô hình hóa |
|---|---|---|---|
| UC01 | Tạo tài khoản khách hàng | Tài khoản | UI + API xác nhận |
| UC02 | Đăng nhập và đăng xuất | Tài khoản | UI + API xác nhận |
| UC03 | Khôi phục mật khẩu | Tài khoản | UI + API xác nhận |
| UC04 | Xác minh OTP email | Tài khoản | Hành vi xác nhận trong đăng ký/khôi phục; không xem SMTP là bên xác minh OTP |
| UC05 | Xem hồ sơ và đổi mật khẩu cá nhân | Tài khoản | UI xác nhận xem hồ sơ/đổi mật khẩu; API cập nhật hồ sơ chưa thấy UI gọi |
| UC06 | Quản lý địa chỉ giao hàng đã lưu | Bán hàng trực tuyến | UI/API xác nhận |
| UC07 | Tra cứu thực đơn và khuyến mãi | Bán hàng trực tuyến | UI/API xác nhận |
| UC08 | Quản lý giỏ hàng | Bán hàng trực tuyến | UI/API xác nhận |
| UC09 | Tính phí giao hàng | Bán hàng trực tuyến | UI/API; gọi Photon và OSRM |
| UC10 | Đặt hàng trực tuyến | Bán hàng trực tuyến | UI/API xác nhận |
| UC11 | Thanh toán qua MoMo | Thanh toán | UI/API/IPN; phụ thuộc cấu hình và dịch vụ MoMo |
| UC12 | Theo dõi đơn hàng của tôi | Bán hàng trực tuyến | UI/API/Socket.IO xác nhận |
| UC13 | Hủy đơn hàng của tôi | Bán hàng trực tuyến | UI/API xác nhận |
| UC14 | Xử lý đơn hàng cửa hàng | Vận hành | UI/API xác nhận |
| UC15 | Tạo đơn bán tại POS | Vận hành | UI/API xác nhận |
| UC16 | Tra cứu đơn POS và xem tổng hợp sổ quỹ | Vận hành | Triển khai một phần; sổ quỹ là phép tính trên đơn POS, không có sổ cái riêng |
| UC17 | Xem dashboard và báo cáo bán hàng | Vận hành | UI/API xác nhận; có lưu ý về cách tính |
| UC18 | Xem tồn kho và lịch sử giao dịch | Kho | UI/API xác nhận |
| UC19 | Ghi nhận giao dịch kho | Kho | UI/API xác nhận; điều chỉnh chỉ cho quản lý/admin |
| UC20 | Quản lý phiếu nhập kho | Kho | UI/API xác nhận |
| UC21 | Quản lý dữ liệu kho | Kho | UI/API cho nguyên liệu, nhà cung cấp, recipe; danh sách recipe có dấu hiệu gọi nhầm endpoint |
| UC22 | Quản lý sản phẩm, danh mục và khuyến mãi | Danh mục | UI/API sản phẩm và khuyến mãi; CRUD danh mục chỉ xác nhận backend |
| UC23 | Quản lý nhân viên | Quản trị | UI/API xác nhận; thao tác reset mật khẩu riêng chưa thấy UI gọi |
| UC24 | Gán vai trò nhân viên | Quản trị | UI/API xác nhận; chỉ Admin |
| UC25 | Quản lý tài khoản người dùng | Quản trị | UI/API xác nhận; chỉ Admin |
| UC26 | Cấu hình giao hàng cửa hàng | Quản trị | UI/API xác nhận; chỉ Admin |
| UC27 | Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn | Kho | UI/API xác nhận |
| UC28 | Mua lại đơn hàng | Bán hàng trực tuyến | UI gọi API giỏ hàng; sản phẩm thiếu bị bỏ qua; thao tác nhiều request không nguyên tử |
| UC29 | Sửa thông tin đơn hàng của tôi | Bán hàng trực tuyến | UI/API xác nhận; chỉ đơn pending của chủ tài khoản |

## Quy ước đọc luồng

- Mỗi dòng `A → B` là luồng điều khiển có hướng; guard đặt trong ngoặc vuông trên cạnh. `Yes/No` chỉ dùng khi điều kiện có hai nhánh.
- `●` là nút bắt đầu, `◎` là kết thúc của hoạt động được mô tả. Một flow có thể có nhiều kết thúc hợp lệ: thành công, bị từ chối, hoặc thất bại.
- Swimlane Actor mô tả thao tác trực tiếp của người dùng; lane Hệ thống gồm giao diện, API, dịch vụ nội bộ và persistence. Dịch vụ ngoài chỉ là lane riêng khi hệ thống thực sự gọi nó.
- Một số hàng ghi `API/DB` vì truy vấn/lưu DB được gọi đồng bộ bên trong route và không có hành vi DB độc lập với API; khi vẽ nhiều lane, đặt các Activity “tìm/lưu/cập nhật record” ở làn CSDL riêng, giữ kiểm tra quyền/quy tắc ở làn Backend/API. Các lane UI, API, DB, Actor ngoài không được gộp thành lane Actor.
- Lỗi validation ở giao diện thường quay lại bước nhập; lỗi API hiển thị thông báo và giữ trang/biểu mẫu, trừ khi nêu khác.
- UC là phân nhóm nghiệp vụ, không có nghĩa tất cả hành động con bắt buộc chạy liên tiếp trong một lần. Chỉ mô tả chuỗi thực tế và ghi rõ nhánh tuỳ chọn.
- UC04 là hành vi OTP được dùng trong đăng ký và khôi phục mật khẩu; OTP được gửi bởi SMTP, còn đối chiếu mã/thời hạn do backend thực hiện.
- Ảnh mẫu đính kèm có bước “gửi link xác thực/kích hoạt tài khoản”; không dùng bước đó làm kết luận vì luồng source hiện tại là gửi và nhập OTP.

## Tài liệu luồng

- [UC01–UC05: Tài khoản và xác thực](01-account-activity.md)
- [UC06–UC13: Bán hàng trực tuyến](02-online-activity.md)
- [UC14–UC17: Vận hành cửa hàng, POS và báo cáo](03-store-activity.md)
- [UC18–UC27: Kho và quản trị](04-inventory-admin-activity.md)
- [Danh sách các tờ biểu đồ nên vẽ và lý do tách](05-diagram-sheets.md)
- [Mã Activity/Decision, cạnh, bố cục và checklist vẽ theo UC](06-node-edge-checklists.md)
- [Checklist coverage và giới hạn xác minh](07-final-checklist.md)
- [Luồng gộp cho đúng 29 biểu đồ (một tờ mỗi UC)](08-flows-29-diagrams.md)

## Chức năng cần tách thành nhiều tờ

Để tránh biểu đồ dày, danh sách 29 chức năng nghiệp vụ được trình bày bằng **35 tờ biểu đồ/flow**. Số UC vẫn giữ nguyên; hậu tố `a/b/c` chỉ là mã tờ biểu đồ, không phải Use Case mới. UC04 là hành vi OTP dùng chung, được thể hiện bên trong luồng UC01/UC03, không vẽ thành giao diện độc lập.

- UC02a đăng nhập / UC02b đăng xuất.
- UC05a xem hồ sơ / UC05b đổi mật khẩu.
- UC16a tra cứu đơn POS / UC16b tổng hợp sổ quỹ POS.
- UC17a dashboard / UC17b report.
- UC21a nguyên liệu / UC21b nhà cung cấp / UC21c công thức.
- UC27a tiêu thụ/hoàn tác tự động theo trạng thái đơn / UC27b xem và retry thủ công.

Các UC còn lại mỗi UC một tờ; riêng UC10 hiển thị nhánh COD và điểm chuyển sang UC11. Không gộp luồng quầy POS MoMo vào luồng checkout trực tuyến: UC15 có trình tự tạo order riêng.
- UC28–UC29 nằm trong [UC06–UC13: Bán hàng trực tuyến](02-online-activity.md).

## Giới hạn kiểm chứng

Các luồng lỗi và quyết định được lấy từ UI/API đã rà trong source, không phải kết quả kiểm thử tích hợp với SMTP, Photon, OSRM hoặc MoMo. Đặc biệt, cấu hình môi trường và khả năng sẵn sàng của dịch vụ ngoài chưa được xác minh. Nơi API có thật nhưng UI chưa xác minh, tài liệu ghi riêng để không mô tả hành vi chưa chứng minh là thao tác người dùng đã được triển khai. Chưa tìm thấy chức năng mua lại thông qua endpoint đặt lại đơn; UC28 thực hiện bằng cách lặp lại thao tác thêm từng item vào giỏ.
