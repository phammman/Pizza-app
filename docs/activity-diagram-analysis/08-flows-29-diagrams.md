# Luồng Activity cho 29 biểu đồ Manax

Tài liệu này quy về **29 biểu đồ, một biểu đồ cho mỗi UC**. Các luồng vốn được tách thành nhiều tờ ở danh sách 35 tờ được gộp lại theo UC: đăng nhập/đăng xuất, xem hồ sơ/đổi mật khẩu, tra cứu/sổ quỹ POS, dashboard/report, dữ liệu kho, và tiêu thụ tự động/thủ công. Với các hành vi không thuộc cùng một lần tương tác, dùng các nhánh hoạt động độc lập có chung Initial/Decision “Chọn chức năng”, hoặc ghi đây là flow riêng trong cùng khung biểu đồ; không nối giả tạo để biểu diễn trình tự bắt buộc.

Quy ước: `●` Initial, `◎+` kết thúc thành công, `◎-` kết thúc lỗi/từ chối, `◎~` kết thúc với hành vi triển khai một phần. `D#` là Decision, guard nằm trong `[ ]`. Mũi tên `→` là Control Flow. Không dùng `include/extend`; không tạo Fork/Join cho các request tuần tự. Lane Database được tách riêng khi có activity đọc/ghi dữ liệu; không xem MongoDB là Actor nghiệp vụ.

## Danh sách

1. UC01 Tạo tài khoản khách hàng
2. UC02 Đăng nhập và đăng xuất
3. UC03 Khôi phục mật khẩu
4. UC04 Xác minh OTP email
5. UC05 Xem hồ sơ và đổi mật khẩu cá nhân
6. UC06 Quản lý địa chỉ giao hàng đã lưu
7. UC07 Tra cứu thực đơn và khuyến mãi
8. UC08 Quản lý giỏ hàng
9. UC09 Tính phí giao hàng
10. UC10 Đặt hàng trực tuyến
11. UC11 Thanh toán qua MoMo
12. UC12 Theo dõi đơn hàng của tôi
13. UC13 Hủy đơn hàng của tôi
14. UC14 Xử lý đơn hàng cửa hàng
15. UC15 Tạo đơn bán tại POS
16. UC16 Tra cứu đơn POS và xem tổng hợp sổ quỹ
17. UC17 Xem dashboard và báo cáo bán hàng
18. UC18 Xem tồn kho và lịch sử giao dịch
19. UC19 Ghi nhận giao dịch kho
20. UC20 Quản lý phiếu nhập kho
21. UC21 Quản lý dữ liệu kho
22. UC22 Quản lý sản phẩm, danh mục và khuyến mãi
23. UC23 Quản lý nhân viên
24. UC24 Gán vai trò nhân viên
25. UC25 Quản lý tài khoản người dùng
26. UC26 Cấu hình giao hàng cửa hàng
27. UC27 Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn
28. UC28 Mua lại đơn hàng
29. UC29 Sửa thông tin đơn hàng của tôi

Các luồng chi tiết và source liên quan được dẫn theo từng nhóm: [UC01–UC05](01-account-activity.md), [UC06–UC13 và UC28–UC29](02-online-activity.md), [UC14–UC17](03-store-activity.md), [UC18–UC27](04-inventory-admin-activity.md).

## UC01 — Tạo tài khoản khách hàng

**Swimlane trái→phải:** Khách hàng | Giao diện đăng ký | Backend/Auth và CSDL | SMTP Gmail.  
**Bắt đầu:** khách mở đăng ký. **Kết thúc:** tài khoản user được tạo và chuyển tới đăng nhập, hoặc lỗi để khách sửa/thử lại.

**Luồng và mũi tên**

`● → A1 Nhập tên/email → D1 UI kiểm tra bắt buộc → [thiếu] A1 / [đủ] A2 POST /auth/send-otp → A3 Backend tìm email → D2 email tồn tại?`

- `D2 [có] → A9 báo email đã tồn tại → ◎-`.
- `D2 [không] → A4 sinh OTP 6 số và lưu 5 phút → A5 SMTP gửi OTP → D3 gửi thành công?`
- `D3 [không] → A9 hiển thị lỗi, ở bước email → ◎-` (có thể bắt đầu lại; gửi lại từ UI sau countdown 60 giây).
- `D3 [có] → A6 khách nhập OTP → D4 đủ 6 số?`
- `D4 [không] → A6`; `[có] → A7 POST /auth/verify-otp → D5 OTP tồn tại/còn hạn/đúng?`
- `D5 [không] → A9 báo sai/thiếu/hết hạn; nhập lại hoặc xin OTP mới`; `[có] → A8 nhập mật khẩu/xác nhận/chấp thuận điều khoản → D6 mật khẩu ≥6, khớp, chấp thuận?`
- `D6 [không] → A8`; `[có] → A10 POST /auth/register → Backend kiểm lại OTP và email → D7 hợp lệ?`
- `D7 [không] → A9`; `[có] → A11 hash mật khẩu, tạo user verified, xóa OTP → UI thông báo thành công → ◎+`.

**Dữ liệu:** tên, email, OTP, mật khẩu, terms; đầu ra user role `user`, `isVerified=true`. `verify-otp` không consume OTP; register kiểm tra lại.

## UC02 — Đăng nhập và đăng xuất

UC02 gồm hai luồng thay thế độc lập. Trong cùng biểu đồ, đặt `● → D0 Người dùng chọn Đăng nhập/Đăng xuất` để chọn nhánh. Swimlane: Người dùng | Giao diện/Auth client | Auth API | CSDL Session/User | Socket/Admin window.

### Nhánh đăng nhập

`D0 [Đăng nhập] → A1 nhập email/password và đồng ý điều khoản → D1 đồng ý?`

- `[không] → A9 báo lỗi → ◎-`; `[có] → A2 POST /auth/login → A3 tìm user → D2 tồn tại?`
- `[không] → A9`; `[có] → D3 active? [không] → A9 account locked; [có] → D4 password đúng?`
- `[không] → A9`; `[có] → A4 tạo AuthSession 7 ngày + ký JWT → A5 client lưu token/user, sync socket và phát auth/cart events → D5 role?`
- `[staff/manager/admin] → A6 handoff sang admin window; nếu popup bị chặn, hiện hướng mở trang quản trị → ◎+`.
- `[user] → A7 điều hướng trang chủ → ◎+`.
- `A9 [thử lại] → A1`; `[dừng] → ◎-`.

### Nhánh đăng xuất

`D0 [Đăng xuất] → A10 client POST /auth/logout → A11 API xác thực JWT/session → D6 có session khớp?`

- `[có] → A12 set revokedAt → A13 ngắt Socket.IO session → A14 client xóa token/user/địa chỉ chọn, sync socket → A15 thông báo/điều hướng home → ◎+`.
- `[không, 401] → A14` (client xem 401 là session không còn hiệu lực và vẫn dọn local).
- `[lỗi revoke, 503] → A16 báo lỗi, giữ local session → ◎-`.

## UC03 — Khôi phục mật khẩu

**Swimlane:** Người dùng | ForgotPassword UI | Auth API/CSDL | SMTP Gmail.  
**Dữ liệu:** email, OTP, mật khẩu mới/xác nhận; cập nhật password hash, xóa OTP.

`● → A1 nhập email, trim/lowercase → A2 POST /forgot-password/send-otp → D1 email hợp lệ/tồn tại và còn quota?`

- `[thiếu/không tồn tại/quá quota] → A9 hiển thị 400/429 (có Retry-After) → ◎- hoặc thử lại sau`.
- `[đạt] → A3 tạo OTP, lưu 5 phút → A4 SMTP gửi → D2 gửi được? [không] → A9; [có] → A5 nhập OTP`.
- `A5 → D3 đủ 6 số? [không] → A5; [có] → A6 POST /forgot-password/verify-otp → D4 OTP đúng/còn hạn?`
- `[thiếu/hết hạn] → A9/A5 hoặc xin mã mới`; `[sai và dưới 5 lần] → tăng failedAttempts → A9 → A5`; `[sai lần 5] → xóa OTP → ◎-`; `[đúng] → A7 nhập mật khẩu mới/xác nhận → D5 dài ≥6 và khớp?`
- `[không] → A7`; `[có] → A8 PUT /reset-password → backend kiểm tra OTP lần nữa, tìm user, hash/lưu password, xóa OTP → D6 thành công?`
- `[không, user không tồn tại/lỗi] → A9`; `[có] → A10 báo thành công, sang login → ◎+`.

Giới hạn gửi theo source: 3 lần/email hoặc 10 lần/IP trong 15 phút. Gửi lại qua cùng endpoint và chịu cùng quota.

## UC04 — Xác minh OTP email

UC04 là flow dùng chung, không có màn hình nghiệp vụ độc lập. Nếu vẫn cần hình thứ tư, dùng swimlane Khách hàng | UI của luồng gọi | Auth API/CSDL | SMTP Gmail:

`● → A1 Luồng đăng ký/khôi phục yêu cầu mã → A2 API tạo/lưu OTP → A3 SMTP gửi → A4 khách nhập OTP → A5 API kiểm tra mã/hạn → D1 đúng?`

- `[đúng trong đăng ký] → A6 cho phép sang bước đăng ký; register kiểm OTP lại`.
- `[đúng trong khôi phục] → A7 cho phép sang form reset; reset endpoint kiểm OTP lại`.
- `[sai/hết hạn/không có mã] → A8 báo lỗi, cho nhập lại/xin mã mới`.
- `[reset sai 5 lần] → A9 xóa OTP, trả 429 → ◎-`.

SMTP chỉ nối A3 gửi mã; việc đối chiếu OTP ở A5 do backend thực hiện. Có thể đặt hai call site đăng ký/khôi phục thành hai nhánh, không gộp thành bước nối SMTP xác minh.

## UC05 — Xem hồ sơ và đổi mật khẩu cá nhân

**Swimlane:** Khách hàng | Profile UI | Auth API | CSDL User. Hai nhánh nghiệp vụ độc lập, chọn qua `D0`.

- **Xem:** `● → D0 [Xem hồ sơ] → A1 mở profile → A2 GET /auth/profile với token → D1 token/session/user hợp lệ? [có] → A3 trả user không password → A4 render name/email/phone → ◎+; [không] → A5 trả 401/503/404 → A6 toast “Không tải được thông tin” → ◎-`.
- **Đổi mật khẩu:** `D0 [Đổi mật khẩu] → A7 nhập mật khẩu cũ/mới/xác nhận → D2 mật khẩu mới khớp? [không] → A8 toast, quay A7; [có] → A9 PUT /auth/change-password → API xác thực session/tìm user → D3 user/session tồn tại? [không] → A12 lỗi; [có] → D4 current password đúng? [không] → A12; [có] → A10 hash/lưu → A11 toast success/xóa input → ◎+; A12 toast lỗi → ◎- hoặc A7 để thử lại`.

`PUT /auth/update-profile` có trong backend nhưng chưa thấy UI gọi; không vẽ thao tác sửa hồ sơ như chức năng UI đã xác nhận. Endpoint đổi mật khẩu không revoke phiên hiện tại.

## UC06 — Quản lý địa chỉ giao hàng đã lưu

**Swimlane:** Khách hàng | Checkout/Address UI | Address API/CSDL User | Photon | Browser Geolocation.

`● → A1 mở checkout → A2 tải addresses/settings → D1 tải được? [không] A10 báo lỗi; [có] A3 chọn địa chỉ saved hợp lệ, nếu không thì default, nếu không thì địa chỉ verified đầu tiên → D2 chọn hành động?`

- `[xem/chọn] → A3 → ◎+` (ID chọn được lưu localStorage).
- `[thêm/sửa] → A4 nhập người nhận/phone/label/address/coordinates → D3 tìm theo địa chỉ hay vị trí thiết bị?`
- Search: `[query <3 ký tự] → A4`; `[>=3] → A5 Photon search → A6 chọn gợi ý/pin → A7 Photon reverse`.
- Geolocation: `D3 [vị trí thiết bị] → A8 Browser Geolocation → D4 thành công/được cấp quyền? [không] → A10; [có] → A7`.
- `A7 → D5 tọa độ/địa chỉ hợp lệ? [không] → A10/A4; [có] → A9 POST thêm hoặc PATCH sửa → API verify lại và lưu → D6 lưu được? [có] → A11 reload/toast → D2; [không] → A10`.
- `[đặt mặc định] → A12 PATCH default → API bỏ default các địa chỉ khác → A11`.
- `[xóa] → A13 DELETE → nếu xóa default thì gán địa chỉ còn lại đầu tiên → A11`.
- `A10 hiển thị lỗi; cho sửa/thử lại → A4 hoặc ◎-`.

## UC07 — Tra cứu thực đơn và khuyến mãi

**Swimlane:** Khách hàng | Catalog UI | Product API/CSDL Product+Category | Socket.IO.

`● → A1 mở danh mục → A2 nhập search/chọn category-sort-page → A3 GET /products (search debounce 400ms; đổi filter reset page=1) → A4 backend resolve category slug/lọc/sort/paginate → D1 có kết quả?`

- `[có] → A5 render cards, price, promo, stock, pagination → D2 chọn xem chi tiết? [không] → chờ thao tác; [có] → A6 GET /products/:id → D3 product tồn tại? [có] → A7 hiển thị detail; [không] → A9 404`.
- `[không] → A8 hiển thị empty state`.
- `catalog:changed → A3 tải lại danh sách`.
- `[lỗi API] → A9 kết thúc loading/log lỗi → ◎-`.

Size hết hàng vô hiệu hóa thao tác mua ở UI. Giá giảm lấy từ dữ liệu product/promotion active window.

## UC08 — Quản lý giỏ hàng

**Swimlane:** Khách hàng | Product/Cart UI | Cart API/CSDL Cart+Product.

`● → A1 chọn product/size/quantity → D1 size và quantity UI hợp lệ? [không] → A1; [có] → A2 POST /cart → A3 kiểm token/product/size/stock, tính giá hiện tại, merge hoặc tạo cart item → D2 API hợp lệ?`

- `[không] → A9 hiển thị 400/404 (hết hàng/size/product) → ◎- hoặc sửa lựa chọn`.
- `[có] → A4 GET/render cart → D3 thao tác?`
- `[update qty] → A5 PUT cart → API kiểm tồn/lưu → D4 thành công? [có] → A4; [không] → A9`.
- `[remove/clear] → A6 DELETE → D4 [có] → A4; [không] → A9`. Xóa item có undo trong 7 giây; undo gọi lại add/restore.
- `[checkout] → D5 có selected item? [có] → A7 lưu checkoutItems, điều hướng checkout → ◎+; [không] → A9`.
- `[chỉ xem] → ◎+`.

## UC09 — Tính phí giao hàng

**Swimlane:** Khách hàng | Cart/Checkout UI | Delivery API/service | Photon | OSRM.

`● → A1 UI tải settings/địa chỉ → A2 chọn saved address verified → A3 POST /delivery/quote → D1 address/settings tồn tại?`

- `[không] → A8 báo 404/503, không cho checkout → ◎-`.
- `[có] → A4 Photon reverse verify nhà hàng + điểm đến → D2 verified? [không/lỗi] → A8; [có] → A5 OSRM lấy driving route → D3 route?`
- `[không có route] → A8 422`; `[lỗi network/service] → A8 503`; `[có] → A6 tính km, billable km làm tròn lên, fee = round(base + km × perKm) → A7 trả/hiển thị quote, bật checkout → ◎+`.

Khi tạo order, backend tính quote lại; không tin phí client. External uptime chưa xác minh.

## UC10 — Đặt hàng trực tuyến

**Swimlane:** Khách hàng | Checkout UI | Order API | CSDL Order/Cart/Product | Delivery/Stock services.

`● → A1 chọn địa chỉ/quote/items/note/payment → D1 có địa chỉ, quote và item? [không] → A9 báo lỗi; [có] → A2 POST checkout + idempotency key → A3 xác thực request → D2 key/method/payload/address/cart/product/size hợp lệ?`

- `[không] → A9 hiện 400/404/409 (idempotency khác payload, checkout in progress, failed payment, thiếu dữ liệu, tồn/size sai) → ◎-`.
- `[có] → A4 định giá lại item, tính lại delivery fee, precheck tồn/nguyên liệu, tạo order snapshot pending/payment pending → D3 payment method?`
- `[COD] → A5 finalize: trừ product stock, đánh dấu stockDeducted, xóa dòng giỏ đã đặt → D4 finalize được? [có] → A7 trả thành công, toast, tới my-orders → ◎+; [không] → A9 → ◎-`.
- `[MoMo] → A6 chuyển UC11 tạo giao dịch → A8 hiển thị kết quả QR/payment hoặc lỗi theo UC11`.

Precheck nguyên liệu không reserve tồn. Đơn COD sau tạo vẫn status pending, paymentStatus pending.

## UC11 — Thanh toán qua MoMo

**Swimlane:** Khách hàng/Nhân viên (POS) | Checkout/POS/Result UI | Order API | MoMo Service | MoMo | CSDL Order/Stock.

Hai luồng trong một biểu đồ: tạo payment và callback/IPN.

### Tạo giao dịch
`● → A1 checkout/POS gửi yêu cầu MoMo → A2 service tạo HMAC-signed captureWallet → A3 POST MoMo → D1 result?`

- `[exception/outcome unknown] → A8 trả 502 PAYMENT_OUTCOME_UNKNOWN, hướng dẫn kiểm tra đơn → ◎-`.
- `[resultCode != 0] → A8 lưu/thông báo failed 502 PAYMENT_FAILED → ◎-`.
- `[thành công] → A4 lưu request/order id, message, payURL/QR/deeplink, complete checkout → A5 UI hiển thị QR/link`.
- MoMo return route chỉ redirect query result; `A5 → A6 Result page GET order → D2 paymentStatus? [paid|failed|pending] → hiển thị dữ liệu đã lưu → ◎+`.

### IPN
`IPN callback → A7 verify signature → D3 signature hợp lệ? [không] → A8 trả lỗi; [có] → A9 tìm order → D4 tồn tại? [không] → A8; [đã paid] → A10 duplicate success ack; [có và chưa paid] → D5 MoMo resultCode thành công?`

- `[thành công] → A11 finalize stock, set paid + confirmed, lưu transaction, thử consumption, emit order status → A12 trả ack → ◎+`.
- `[thất bại] → A13 set payment failed/lưu transaction, không đổi order status → A12 → ◎+`.
- Consumption lỗi trong MoMo callback được log; không coi query return là xác nhận thanh toán.

## UC12 — Theo dõi đơn hàng của tôi

**Swimlane:** Khách hàng | MyOrders/OrderResult UI | Order API/CSDL Order | Socket.IO.

`● → A1 mở history → A2 GET /orders/my-orders → API chỉ lấy order của user, populate items, sort mới nhất → D1 fetch thành công?`

- `[không] → A8 log/hiển thị lỗi theo UI → ◎-`.
- `[có] → A3 render danh sách/status/filter tabs → D2 mở chi tiết? [không] → chờ/list → ◎+; [có] → A4 GET /orders/:id → D3 order tồn tại và owner hoặc staff? [404/403] → A8; [có] → A5 render detail/payment status → ◎+`.
- `Socket order_status_updated/order_info_updated → A6 toast → A7 refresh list → A3`.
- Khi socket không nhận event, tải API vẫn là cách xem; không giả định socket là bắt buộc để đọc lịch sử.

## UC13 — Hủy đơn hàng của tôi

**Swimlane:** Khách hàng | MyOrders UI | Order API | Order/Stock/Consumption DB+service | Socket.IO.

`● → A1 tải đơn → D1 status pending? [không] → ◎+ (không có nút hủy); [có] → A2 chọn reason → D2 reason “khác”? [có] → A3 nhập text; [không] bỏ qua → A4 xác nhận → A5 PATCH /orders/:id/cancel → A6 kiểm order/owner/status/payment → D3 được phép?`

- `[không tồn tại/không phải owner/không pending/đã paid] → A9 lỗi 404/403/400, giữ modal → ◎-`.
- `[được phép] → A7 set cancelled/reason/time, revert consumed ingredients, restore stock nếu đã deduction → A8 save + emit order_status_updated → A10 toast/reload → ◎+`.
- `[lỗi API/service] → A9 toast thất bại, giữ modal → ◎-`.

Không có refund MoMo trong handler; paid order bị chặn. Server không bắt buộc reason.

## UC14 — Xử lý đơn hàng cửa hàng

**Swimlane:** Nhân viên/Quản lý/Admin | Orders UI | Order API | CSDL Order/Stock/Consumption | Socket.IO.

`● → A1 GET /orders/admin/all → D1 role được phép? [không] → A9 401/403; [có] → A2 lọc status/tìm tên-phone-id → A3 chọn order → A4 GET detail → D2 tồn tại/được xem? [không] → A9; [có] → A5 chọn status → A6 PUT /orders/:id/status → D3 order/status hợp lệ? [không] → A9; [có] → D4 status đích?`

- `[cancelled] → A7 revert ingredient consumption`.
- `[confirmed/shipping/done] → A8 consume ingredients`.
- `[pending] → A10 bảo đảm consumption chưa bị revert`.
- `A7/A8/A10 → D5 consumption? [config error được phép warning] → A11 warning, vẫn tiếp tục; [shortage/other error] → A9 409, không đổi status; [OK] → A12 save status, nếu cancel thì restore stock → A13 emit customer event nếu non-POS → A14 refresh/toast/warning → ◎+`.

Backend không bắt buộc thứ tự chuyển status. Lỗi danh sách bị log; không thêm nhánh chuyển trạng thái không có trong code.

## UC15 — Tạo đơn bán tại POS

**Swimlane:** Nhân viên/Quản lý/Admin | POS UI/localStorage | Order API/CSDL | Stock/Consumption service | MoMo.

`● → A1 mở POS/chọn tab → A2 load products → A3 search/chọn item/size/qty → D1 stock đủ, tab chưa complete? [không] quay chỉnh hoặc bỏ item; [có] thêm vào draft → A4 nhấn thanh toán → D2 đơn rỗng? [có] → A9 báo lỗi; [không] → D3 cash hay MoMo?`

- `[cash] → A5 POST /orders/pos → A6 API kiểm role/items/payment/product/size/stock/ingredient → D4 hợp lệ? [không] → A9; [có] → A7 tạo order pending/paid, trừ product stock, consume ingredient`.
- `[thiếu ingredient] → A10 lưu cancelled/restore stock/409 → ◎-`; `[config lỗi được bỏ qua/log] → A11 tiếp tục`.
- `[MoMo] → A12 POST POS, tạo QR, order pending/pending → A13 poll order mỗi 3s → MoMo IPN → D5 paid? [failed] → A9; [paid] → A14 cho phép hoàn tất`.
- `A14 PUT status done → D6 thành công? [không] → A9; [có] → A15 mark tab complete → ◎+`.

Cash thường tạo pending/paid; MoMo khởi tạo pending/pending, IPN success thành confirmed/paid, sau đó status done. Draft lưu localStorage; completion không xóa items khỏi tab.

## UC16 — Tra cứu đơn POS và xem tổng hợp sổ quỹ

**Swimlane:** Nhân viên/Quản lý/Admin | POS UI | Orders API/CSDL. Hai nhánh độc lập được chọn sau khi mở POS tools.

- `● → D0 chọn Tra cứu hay Sổ quỹ → A1 GET /orders/pos-orders (lọc note “Đơn POS:”) → D1 fetch OK? [không] → A9 hiện lỗi; [có] → D2 nhánh?`
- **Tra cứu:** `[Tra cứu] → A2 lọc ID/name/phone → A3 chọn order → A4 hiển thị items/tổng/payment/receipt → D3 in? [có] browser print → A4; [không] → ◎+`.
- **Sổ quỹ:** `[Sổ quỹ] → A5 lọc search/date → A6 tính tổng từ orders ở client → A7 chọn voucher xem detail → A8 render summary; opening/other income/expense/refund/deposit/withdrawal là 0 → ◎~`.
- Date/channel ở tra cứu không wired; Hoàn trả/Tạo phiếu/upload không có handler, không nối đến xử lý thành công. Không có ledger API/model riêng. Summary không lọc cancelled hoặc failed/unpaid.

## UC17 — Xem dashboard và báo cáo bán hàng

**Swimlane:** Nhân viên/Quản lý/Admin | Dashboard/Report UI | Dashboard/Order API | CSDL Orders/Products/Users. Chọn chức năng sau mở module.

- `● → D0 Dashboard hay Report?`
- **Dashboard:** `[Dashboard] → A1 GET /dashboard/stats → D1 trả dữ liệu? [có] → A2 render KPI/chart/latest 5 → ◎+; [không/lỗi] → A3 log và giữ Loading → ◎~`. `dashboard:changed → A1`.
- **Report:** `[Report] → A4 GET /orders/admin/all → A5 chọn period/group → A6 filter client-side → A7 aggregate revenue/count/customer/chart/top products → A8 render → ◎+`. Lỗi fetch bị log, UI vẫn dùng dữ liệu rỗng/đã có.
- Dashboard count/revenue dùng order khác cancelled nhưng không loại unpaid/failed. Report loại cancelled khỏi nhiều chỉ số nhưng vẫn đưa vào mẫu số cancellation rate; 7/30-day filter dùng `diffDays <= N` không có lower bound.

## UC18 — Xem tồn kho và lịch sử giao dịch

**Swimlane:** Nhân viên/Quản lý/Admin | Inventory UI | Inventory API | CSDL Ingredient/Transaction.

`● → A1 mở /inventory → A2 GET /inventory/stats → D1 thành công? [không] → A9 lỗi; [có] → A3 hiển thị totals/low stock/7-day movement/6 recent tx → D2 chọn tab?`

- `[ingredients] → A4 query search/filter/page GET /inventory/ingredients → A5 render list → D3 chọn detail? [có] → A6 GET ingredient detail + latest 10 transactions → A7 render → ◎+; [không] → tiếp tục browse`.
- `[history] → A8 GET /inventory/transactions với type/ingredient/date/search → A7 render history → ◎+`.
- Các nhánh chỉ đọc; status theo quantity/minStock, stock value theo quantity×import price.

## UC19 — Ghi nhận giao dịch kho

**Swimlane:** Nhân viên/Quản lý/Admin | StockModal | Inventory API | Ingredient/Transaction DB.

`● → A1 mở ingredient detail → A2 chọn import/export/adjust → D1 adjust? [staff] → A9 từ chối/ẩn; [admin/manager] → A3; [import/export] → A3 → A4 nhập qty/price/supplier/reason → A5 POST transaction → D2 ingredient active/tồn tại và dữ liệu hợp lệ?`

- `[không] → A9 lỗi`.
- `[có] → D3 loại giao dịch? import/export phải qty>0; export≤stock; adjust target≥0, reason bắt buộc, target≠current. Vi phạm → A9`.
- `[đạt] → A6 atomic update tồn → D4 update được? [không do concurrent/thiếu tồn] → A9 conflict; [có] → A7 ghi transaction snapshot → D5 log được? [không] → A8 rollback stock → A9; [có] → A10 trả ingredient+transaction, refresh UI → ◎+`.

## UC20 — Quản lý phiếu nhập kho

**Swimlane:** Nhân viên/Quản lý/Admin | Receipts UI/Form | Stock Receipt API | CSDL Receipt/Supplier/Ingredient/Transactions.

`● → A1 GET list/detail → D1 chọn action?`

- `[new] → A2 nhập supplier/date/1..100 lines/request ID → A3 API validate supplier active, dates, active ingredients, qty>0, price≥0, expiry → D2 hợp lệ? [không] A9; [trùng request ID] trả receipt hiện có; [có] A4 tạo draft → D3 confirm ngay?`
- `[không] → A10 hiển thị draft → ◎+`; `[có] → A5 confirm`.
- `[edit] → A6 kiểm draft và quyền sở hữu (staff chỉ draft của mình) → D4 hợp lệ? [không] A9; [có] cập nhật draft → A10`.
- `[cancel] → A7 chỉ cancel draft, staff own draft → D4; success A10`.
- `[confirm] → A5 POST confirm → D5 cancelled/already-confirmed/processing-active? [có] → A9; [processing stale/eligible] → A8 mark processing, cộng từng line đúng một lần, ghi linked import tx/idempotency markers → set confirmed → A10`.
- `[confirm fails] → saved draft có thể được trả lại để retry`; lỗi cuối → A9 → ◎-.

## UC21 — Quản lý dữ liệu kho

**Swimlane:** Admin/Quản lý (ghi) + Nhân viên (đọc) | Inventory/Supplier/Recipe UI | Inventory/Supplier/Recipe API | CSDL.

Sau Initial `→ D0 chọn dữ liệu nguyên liệu/nhà cung cấp/công thức`:

- **Nguyên liệu:** list → create/edit/status → validate name/unit/duplicate/quantity/price → `[invalid]` báo lỗi; `[valid]` lưu. Quantity không sửa qua generic edit; positive opening stock tạo import transaction; deactivate thay vì delete.
- **Nhà cung cấp:** list → create/edit/status → validate required unique name và phone/email → `[invalid]` lỗi; `[valid]` lưu/toggle. Inactive supplier không dùng trên phiếu nhập.
- **Công thức:** chọn product/size → GET recipe + active ingredients → edit rows → D1 save/delete/cancel. Save validate size/product, ingredient active/distinct, positive compatible units → `[invalid]` trả row errors; `[valid]` upsert recipe, trả cost/stock/warnings. Delete → remove recipe. `RecipesTab` list hiện gọi `/stock-receipts` thay vì recipe overview; editor gọi API recipe đúng.

## UC22 — Quản lý sản phẩm, danh mục và khuyến mãi

**Swimlane:** Admin/Quản lý | Product/Promotion UI | Product/Category API | CSDL Product/Category | catalog realtime.

`● → A1 GET products/list → D0 chọn tạo/sửa/xóa product hoặc sửa promotion`.

- `[create/edit] → A2 load categories và nhập fields/image/size/price/stock/promotion → A3 POST/PUT product → D1 auth/data hợp lệ? [không] → A8 form error; [có] → A4 persist product → A5 emit catalog-change → A6 refresh → ◎+`.
- `[promotion]` là nhánh update product fields: value dương lưu type/value/date; blank/nonpositive khi update xóa promotion. Model xác định percent/fixed/date window; discount không hạ dưới 0.
- `[delete] → API kiểm role/record → success refresh hoặc error`.
- Category GET dùng trong form; backend CRUD category tồn tại nhưng không tìm thấy UI create/update/delete, không vẽ thành thao tác UI hoàn chỉnh.

## UC23 — Quản lý nhân viên

**Swimlane:** Quản lý/Admin | Staff UI | Employee API | CSDL User.

`● → A1 GET staff list/detail → D0 chọn create/edit/delete`.

- `[create] → A2 nhập name/email/password/role → D1 actor manager? [có] ép role=staff; [admin] có thể staff/manager → A3 API validate unique email/password → D2 hợp lệ? [không] A9; [có] hash và tạo active/verified user → A8 refresh`.
- `[edit] → A4 GET detail/đổi fields → A5 PUT → D3 target/role/email hợp lệ và quyền? [không] A9; [có] update/hash password nếu có → A8`.
- `[delete] → A6 DELETE → D3 cấm admin, manager không sửa/xóa manager khác, cấm self-delete → A9; được phép hard delete → A8`.
- `A8 refresh/toast → ◎+`; `A9 lỗi → ◎-/sửa lại`.

Không thấy UI gọi endpoint reset password riêng; không đưa thành thao tác được xác nhận trong sơ đồ.

## UC24 — Gán vai trò nhân viên

**Swimlane:** Admin | Permissions UI | Employee API | CSDL User.

`● → A1 GET /employees → A2 chọn nhân viên → A3 chọn staff/manager → A4 PUT /employees/:id/role → D1 caller admin, target tồn tại/không phải admin, role hợp lệ?`

- `[không] → A6 trả 400/403/404, UI báo lỗi → ◎-`.
- `[có] → A5 cập nhật User.role, bỏ password khỏi response → A7 reload/display success → ◎+`.

UI này chỉ gán staff hoặc manager; không suy ra gán customer/admin ở UC24.

## UC25 — Quản lý tài khoản người dùng

**Swimlane:** Admin | Account UI | Account API | CSDL User.

`● → A1 GET list/detail → D0 action create/update/toggle status/reset password`.

- `[create] → A2 nhập name/email/password/role → A3 kiểm required/unique/role → D1 valid? [không] A9; [có] hash+create → A8`.
- `[update] → A4 nhập fields → A5 PUT kiểm role/email/duplicate → D1 → update/hash password nếu có → A8`.
- `[toggle] → A6 PATCH status (endpoint toggle isActive) → D2 self-deactivate admin? [có] A9; [không] toggle+log activity → A8`.
- `[reset password] → A7 nhập password → D3 length≥6? [không] A9; [có] PUT password, hash/lưu → A8`.
- `A8 UI refresh/toast → ◎+`; `A9 trả lỗi auth/duplicate/validation/not-found → ◎-`.

List/detail loại password/OTP khỏi response; chỉ admin được gọi.

## UC26 — Cấu hình giao hàng cửa hàng

**Swimlane:** Admin | DeliverySettings UI | Delivery API | CSDL settings | Photon.

`● → A1 GET /delivery/settings → D1 configured? [không] A2 hiển thị chưa cấu hình; [có] A3 populate settings → A4 admin nhập/chọn address, tọa độ, fees → A5 PUT settings → A6 backend kiểm admin/coordinate/address/baseFee integer≥0/perKm integer>0 → D2 hợp lệ?`

- `[không] → A9 hiển thị validation error → sửa A4 hoặc ◎-`.
- `[có] → A7 Photon reverse verify → D3 verified? [không/lỗi] A9; [có] A8 upsert canonical address/coordinates/fees → A10 success/reload → ◎+`.

Public GET không cấu hình trả `configured:false`; hệ thống không expose tọa độ trong response GET theo route đã rà.

## UC27 — Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn

**Swimlane:** Nhân viên/Quản lý/Admin | Order/Inventory UI | Order/Consumption API | Consumption service | Recipe/Ingredient/Transaction/Order DB.

Sau `● → D0 chọn xử lý tự động theo trạng thái đơn hay xem/retry thủ công`:

- **Tự động:** status request → API `D1 status?`
  - `[cancelled] → A1 revert chỉ quantities đã deducted, restore stock, ghi adjustment transaction, đánh dấu reverted → save order`.
  - `[confirmed/shipping/done] → A2 lấy recipe active theo product/size, đổi unit và aggregate ingredients → D2 recipe? [missing] ghi warning, không deduct; [invalid references/unit] lỗi cấu hình; [valid] → D3 đủ stock?`.
  - `D3 [shortage] trả 409, không trừ một phần; order status không được đổi`; `[đủ] atomic decrement + export transaction + idempotency markers → lưu trạng thái deducted → save order`.
  - Config errors có thể được caller biến thành warning và tiếp tục; MoMo IPN catch/log consumption riêng.
- **Thủ công:** `GET /consumptions` → chọn order → `GET /consumptions/order/:id` → xem detail → D3 retry?
  - `[không]` kết thúc xem detail.
  - `[có] POST retry → D4 order status confirmed/shipping/done? [không] 409; [có] D5 already deducted/reverted? [có] conflict; [không] kiểm recipe/stock`.
  - `[shortage/config error] → lỗi chi tiết`; `[đủ/valid] → idempotent deduction + tx/markers → reload detail/toast`.

Checkout precheck không reserve stock; missing recipe cho phép sale nhưng không deduct ingredient.

## UC28 — Mua lại đơn hàng

**Swimlane:** Khách hàng | MyOrders UI | Cart API | CSDL Cart/Product.

`● → A1 khách chọn Mua lại trên order done/cancelled → A2 duyệt item tuần tự → D1 item có product._id?`

- `[không] → A2 item tiếp theo`.
- `[có] → A3 POST /cart {productId,quantity,size} → A4 API check auth/product/size/stock, lấy giá hiện tại, merge/create → D2 request thành công?`
- `[có] → A2 item tiếp`; `[không] → A8 toast Mua lại thất bại → ◎-`.
- `A2 hết item → A5 phát cart-changed → A6 toast success/navigate shoppingcart → ◎+`.

Nếu lỗi giữa vòng lặp, item trước đó không rollback; có thể cart thành công một phần. Item thiếu product reference bị skip; không có API tạo order mới.

## UC29 — Sửa thông tin đơn hàng của tôi

**Swimlane:** Khách hàng | MyOrders/Edit UI | Order API | CSDL Order/User/Settings | Photon | OSRM.

`● → A1 chọn sửa (UI chỉ hiện pending) → A2 nạp form → A3 sửa recipient/phone/note/địa chỉ saved tùy chọn → A4 submit PATCH /orders/:id → A5 API tìm order/check owner/status → D1 hợp lệ?`

- `[không tồn tại/not owner/not pending] → A11 trả 404/403/400, toast lỗi, giữ form → ◎-`.
- `[owner và pending] → D2 có deliveryAddressId?`
- `[không đổi địa chỉ] → A9 cập nhật các trường được gửi, save order → D4 save? [không] A11; [có] A10 emit order_info_updated, success/close/reload → ◎+`.
- `[đổi địa chỉ] → A6 kiểm địa chỉ thuộc user và settings tồn tại → D3 hợp lệ? [không] A11; [có] A7 Photon reverse-geocode destination/store + OSRM quote`.
- `A7 [service lỗi/no route] → A11`; `[quote OK] → A8 update address snapshot, distance, deliveryFee, subtotal, total → A9 save → D4 → A10 success/emit/reload hoặc A11 error`.

Nếu client gửi raw address không kèm `deliveryAddressId`, API trả 400. Recipient/phone trống sẽ lấy giá trị từ saved address. Không sửa items hoặc payment method.

## Rà soát cuối

- Đủ 29 biểu đồ, mã liên tục UC01–UC29; mỗi biểu đồ nêu lane, Initial, Control Flow, các Decision chính và kết quả.
- Các flow độc lập trong UC02/UC05/UC16/UC17/UC21/UC27 gộp chung một sơ đồ bằng decision chọn quy trình, không khẳng định chúng luôn chạy nối tiếp.
- UC04 được giữ riêng theo danh mục 29 UC; khi cần giảm sơ đồ trùng lặp có thể thể hiện nó như subprocess/call behavior trong UC01 và UC03 thay vì lặp lại activity.
- Không có Fork/Join nghiệp vụ được xác minh trong các luồng này; polling MoMo, realtime event và callback IPN là loop/trigger riêng.
- Hành vi chưa xác minh hoặc partial được nêu ngay trong UC tương ứng; không vẽ UI/API chưa xác nhận thành success path.
- File này là hướng dẫn dữ liệu để vẽ Visual Paradigm/PlantUML; chưa phải PlantUML Activity syntax đã render.
