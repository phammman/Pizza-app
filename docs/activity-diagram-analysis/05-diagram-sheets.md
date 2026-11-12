# Danh sách tờ Activity Diagram đề xuất

Hậu tố a/b/c là mã tờ trong báo cáo, không đổi mã Use Case. Có **29 chức năng UC**, **35 tờ Activity Diagram**; UC04 là hành vi con OTP, vẽ trong UC01/UC03, không có màn hình/route độc lập.

| Tờ | Use Case / mục tiêu của tờ | Swimlane trái→phải | Bắt đầu / kết thúc | Nút quyết định chính | Trạng thái / căn cứ |
|---|---|---|---|---|---|
| UC01 | Tạo tài khoản khách hàng | Khách hàng → UI đăng ký → Auth API/DB → SMTP | Mở đăng ký / account tạo hoặc báo lỗi | email có tồn tại, gửi OTP, OTP hợp lệ, form mật khẩu đạt | UI/API xác nhận; [luồng tài khoản](01-account-activity.md#uc01--tạo-tài-khoản-khách-hàng) |
| UC02a | Đăng nhập | Người dùng → Login UI → Auth API/DB → Socket/Admin window | submit login / đã vào trang hoặc bị từ chối | accepted terms, account tồn tại/active, password đúng, role | UI/API xác nhận |
| UC02b | Đăng xuất | Người dùng → client auth → Auth API/Session DB → Socket.IO | chọn logout / local session đã xóa hoặc lỗi giữ phiên | revoke thành công, session không tồn tại (401), lỗi server | UI/API xác nhận |
| UC03 | Khôi phục mật khẩu | Người dùng → ForgotPassword UI → Auth API/DB → SMTP | nhập email / đổi mật khẩu hoặc kết thúc lỗi | email hợp lệ/tồn tại, send limit, OTP đúng/lượt thử, mật khẩu đạt | UI/API xác nhận |
| UC05a | Xem hồ sơ | Khách hàng → Profile UI → Auth API/DB | mở profile / hiển thị hoặc lỗi tải | token/session/user hợp lệ | UI xác nhận; chỉ đọc |
| UC05b | Đổi mật khẩu cá nhân | Khách hàng → Profile UI → Auth API/DB | submit đổi mật khẩu / lưu hoặc báo lỗi | confirmation matches, user/session tồn tại, current password đúng | UI/API xác nhận |
| UC06 | Quản lý địa chỉ giao hàng | Khách hàng → Checkout/Address UI → Address API/User DB → Photon → Browser location | mở checkout/form / địa chỉ được lưu/chọn hoặc lỗi | query đủ dài, geolocation có quyền, tọa độ/geocode hợp lệ, default/delete fallback | UI/API xác nhận |
| UC07 | Tra cứu menu/sản phẩm | Khách hàng → Catalog UI → Product API/Product DB → Socket.IO | mở category / list/detail hoặc empty/error | lọc/search kết quả, item tồn tại, stock/size | UI/API xác nhận |
| UC08 | Quản lý giỏ | Khách hàng → Product/Cart UI → Cart API/Cart+Product DB | mở/thêm giỏ / giỏ hiển thị hoặc thao tác thất bại | auth, item/size tồn tại, quantity/stock, có item được chọn | UI/API xác nhận |
| UC09 | Tính phí giao hàng | Khách hàng → Cart/Checkout UI → Delivery API/service → Photon → OSRM | yêu cầu quote / fee hiển thị hoặc quote lỗi | address/settings/geocode tồn tại, OSRM route tồn tại | UI/API; external call chưa được kiểm tích hợp |
| UC10 | Đặt hàng trực tuyến | Khách hàng → Checkout UI → Order API/DB + Delivery/stock services | submit checkout / order tạo hoặc reject | key/method/data hợp lệ, địa chỉ, tồn, quote, COD/MoMo | UI/API xác nhận; nhánh payment chi tiết UC11 |
| UC11 | Vòng đời thanh toán MoMo/IPN | Checkout/POS customer/staff → Order API → MoMo service → MoMo → DB | yêu cầu thanh toán hoặc IPN callback / paid, failed, duplicate hoặc error | ký/response/IPN signature, resultCode, order tồn tại, duplicate payment | UI/API code; phụ thuộc credential/endpoint/callback ngoài |
| UC12 | Theo dõi đơn của tôi | Khách hàng → MyOrders/Result UI → Order API/DB → Socket.IO | mở history / list-detail-status hiển thị | tải list/detail, owner/role, realtime update | UI/API/Socket xác nhận |
| UC13 | Hủy đơn của tôi | Khách hàng → MyOrders UI → Order API + stock/consumption → Socket.IO | chọn hủy pending / cancelled hoặc lỗi | order tồn tại, owner, pending, chưa paid | UI/API xác nhận |
| UC14 | Xử lý đơn cửa hàng | Nhân viên/Quản lý/Admin → Orders UI → Order API + order/stock/consumption → Socket.IO | mở danh sách/cập nhật status / status lưu hoặc conflict | quyền, order/status hợp lệ, consume/revert | UI/API xác nhận; backend không ép chuỗi status |
| UC15 | Bán đơn tại POS | Nhân viên/Quản lý/Admin → POS UI/local storage → Order API + stock/consumption → MoMo | mở POS / order done, pending hoặc lỗi | tab/items, stock/recipe, cash/MoMo, IPN result | UI/API xác nhận |
| UC16a | Tra cứu đơn POS | Nhân viên/Quản lý/Admin → OrderSearch UI → Orders API/DB | mở tab / kết quả/detail/print hoặc lỗi | query match; date/channel inputs không wired | Xác nhận; partial controls |
| UC16b | Xem tổng hợp sổ quỹ POS | Nhân viên/Quản lý/Admin → Cashbook UI → Orders API/DB | mở cashbook / summary/detail hoặc lỗi | lọc date/search, voucher exists | Partial; không có ledger riêng, nhiều khoản = 0 |
| UC17a | Xem dashboard | Nhân viên/Quản lý/Admin → Dashboard UI → Dashboard API/DB | mở dashboard / KPI/chart/table hoặc loading/error | fetch có stats | UI/API xác nhận; không lọc payment status |
| UC17b | Xem report | Nhân viên/Quản lý/Admin → Report UI → Orders API/DB | mở report/chọn period / chart/KPI | kỳ lọc, cancelled filter, chart grouping | UI/API xác nhận; kỳ 7/30 ngày không lower bound |
| UC18 | Xem tồn và lịch sử kho | Nhân viên/Quản lý/Admin → Inventory UI → Inventory API/DB | mở tab / thống kê/list/detail/history | lọc/query/page | UI/API xác nhận |
| UC19 | Nhập/xuất/điều chỉnh tồn | Nhân viên/Quản lý/Admin → StockModal → Inventory API → Ingredient/Transaction DB | lưu transaction / stock+transaction lưu hoặc rollback/conflict | active ingredient, qty, sufficient stock, adjustment role/reason | UI/API xác nhận |
| UC20 | Quản lý phiếu nhập | Nhân viên/Quản lý/Admin → Receipts UI/Form → Receipt API → DB | list/create draft/confirm/cancel / draft hoặc confirmed/error | supplier/date/line validity, owner, status, idempotency | UI/API xác nhận |
| UC21a | Quản lý nguyên liệu | Admin/Quản lý; Nhân viên đọc → Inventory UI → Inventory API/DB | tab/create/edit/status / record hoặc validation error | duplicate, unit, quantity/price, active status | UI/API xác nhận |
| UC21b | Quản lý nhà cung cấp | Admin/Quản lý; Nhân viên đọc → Supplier UI → Supplier API/DB | tab/create/edit/status / record hoặc lỗi | required unique name, phone/email validation, active | UI/API xác nhận |
| UC21c | Quản lý công thức | Admin/Quản lý (write), role đọc theo API → Recipe UI → Recipe API/DB | mở editor/save/delete / recipe/cost/stock/warnings hoặc lỗi | product size, ingredient active/distinct, quantity/unit | Editor/API xác nhận; RecipesTab gọi nhầm endpoint list |
| UC22 | Quản lý sản phẩm/khuyến mãi | Admin/Quản lý → Products/Promotion UI → Product API/DB → catalog realtime | list/create/edit/delete / product update hoặc lỗi | authorization/fields; promotion positive/date | Product+promotion UI wired; category CRUD UI chưa thấy |
| UC23 | Quản lý nhân viên | Quản lý/Admin → Staff UI → Employee API/User DB | list/create/edit/delete / record/list hoặc lỗi | actor/target role, duplicate email, self/manager restrictions | UI/API xác nhận; reset password route chưa thấy UI gọi |
| UC24 | Gán vai trò staff/manager | Admin → Permissions UI → Employee API/User DB | chọn employee/role / role saved hoặc reject | target exists/not admin, role staff/manager | UI/API xác nhận |
| UC25 | Quản lý tài khoản | Admin → Account UI → Account API/User DB | list/detail/create/edit/status/password / account saved hoặc reject | required/unique/role/password, prevent self deactivate | UI/API xác nhận |
| UC26 | Cấu hình giao hàng | Admin → DeliverySettings UI → Delivery API/DB → Photon | load/edit/save / settings persisted hoặc lỗi | admin, coordinate/address/fee/geocode | UI/API xác nhận |
| UC27a | Tiêu thụ/hoàn tác tự động | Order API → consumption service → Recipe/Ingredient/Transaction/Order DB | status-changing order / deducted, reverted, warning, conflict | recipe exists/valid, stock enough, status branch | backend+UI panel evidence; MoMo error logged |
| UC27b | Xem và retry tiêu thụ | Nhân viên/Quản lý/Admin → Inventory/Order UI → Consumption API/DB | open tab/order/retry / detail refreshed hoặc conflict | role, order eligible status, already deducted/reverted, stock/recipe | UI/API xác nhận |
| UC28 | Mua lại đơn cũ | Khách hàng → MyOrders UI → Cart API/Cart+Product DB | bấm mua lại trên done/cancelled / giỏ và điều hướng hoặc lỗi | product reference exists, cart API validation/stock | UI/API xác nhận; request tuần tự và không atomic |
| UC29 | Sửa thông tin đơn pending | Khách hàng → EditOrder UI → Order API/DB → Photon/OSRM | mở/sửa form / order update hoặc reject | owner/pending, address/settings/geocode/quote | UI/API xác nhận |

## Các hành vi không tạo thành diagram độc lập

- **UC04 OTP:** không có trang nghiệp vụ độc lập; là một phần luồng registration và password reset, nên tránh vẽ lại cùng một quy trình.
- **Gửi email, ký HMAC, tính giá, DB save, emit Socket.IO:** Activity nội bộ nằm trong swimlane hệ thống; không phải diagram nghiệp vụ tách riêng.
- **Danh mục:** backend CRUD tồn tại nhưng không thấy UI admin gọi create/update/delete category; không vẽ thao tác quản trị category như luồng hoàn chỉnh. GET category trong form sản phẩm chỉ là tải dữ liệu.
- **Hoàn tiền/rebuy endpoint:** không thấy quy trình hoàn tiền; mua lại dùng add-to-cart từng item, không có API tạo lại order.
- **Hãng vận chuyển:** không thấy tích hợp carrier; phí giao sử dụng Photon reverse geocode và OSRM route.
