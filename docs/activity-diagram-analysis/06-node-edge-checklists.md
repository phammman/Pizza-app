# Mã nút, luồng nối và checklist Visual Paradigm

Tệp này bổ sung mã `A#` cho Activity, `D#` cho Decision, `M#` cho Merge, `F#` cho Fork/Join (chỉ khi có song song), cùng cạnh có hướng cho từng tờ trong [danh sách diagram](05-diagram-sheets.md). Làn và chi tiết source/input/output của từng nghiệp vụ được ghi ở [UC01–05](01-account-activity.md), [UC06–13, UC28–29](02-online-activity.md), [UC14–17](03-store-activity.md), [UC18–27](04-inventory-admin-activity.md). Tên tệp có trong cột căn cứ là căn cứ tối thiểu cho Activity đó; API viết dưới dạng path tương đối prefix `/api` theo mount trong `server/src/app.js`.

Quy ước: `I` Initial Node, `E+` Activity Final thành công, `E-` Activity Final bị từ chối/lỗi, `E~` Activity Final hoàn tất có giới hạn/partial. Không tạo Fork/Join giả cho các request tuần tự; các flow UI/API ở đây là tuần tự trừ khi source phát nhiều tác vụ không chờ nhau. Mọi vòng lặp/nhánh quay lại dùng cạnh nêu rõ.

## UC01 — Tạo tài khoản khách hàng

**Làn:** Khách hàng → Register UI → Auth API/DB → SMTP. **Điều kiện trước:** truy cập trang đăng ký; email chưa có tài khoản để hoàn tất. **Kết quả:** user đã verified hoặc form giữ lỗi. Xem luồng chi tiết ở UC01 trong [tài liệu tài khoản](01-account-activity.md).

| ID / lane | Hoạt động; input → output | Đi vào → đi ra | Evidence |
|---|---|---|---|
| A1 Customer | Chọn đăng ký, nhập tên/email → thông tin form | I → A2 | `Register.jsx` |
| A2 UI | Kiểm tra tên/email không rỗng → form hợp lệ/lỗi | A1 → D1 | `Register.jsx` |
| D1 UI | Form đầu vào có đủ? | D1 yes → A3; no → A1 | `Register.jsx` |
| A3 UI | Gửi yêu cầu OTP | D1 yes → A4 | POST `/auth/send-otp` |
| A4 API | Tìm email account | A3 → D2 | `authRoute.js` send-otp |
| D2 API | Email đã tồn tại? | yes → A12; no → A5 | 400 conflict |
| A5 API | Tạo OTP 6 số và ghi store 5 phút | D2 no → A6 | `authRoute.js` |
| A6 SMTP | Gửi OTP | A5 → D3 | `mailService.js` |
| D3 API | Gửi mail thành công? | yes → A7; no → A12 | 500/error response |
| A7 Customer/UI | Nhập OTP, yêu cầu xác minh | D3 yes → A8 | `Register.jsx` |
| A8 UI | Kiểm tra OTP dài 6 chữ số | A7 → D4 | `Register.jsx` |
| D4 UI | Đủ 6 số? | yes → A9; no → A7 | local validation |
| A9 API | Đối chiếu OTP và hạn dùng | D4 yes → D5 | POST `/auth/verify-otp` |
| D5 API | OTP tồn tại/còn hạn/đúng? | yes → A10; no → A12 | verify route |
| A10 Customer/UI | Nhập password/confirm và chấp thuận điều khoản | D5 yes → D6 | `Register.jsx` |
| D6 UI | Password ≥6, confirm khớp, terms accepted? | yes → A11; no → A10 | local validation |
| A11 API | Recheck OTP, duplicate email; hash password | D6 yes → D7 | POST `/auth/register` |
| D7 API | Recheck đạt? | yes → A13; no → A12 | `authRoute.js` |
| A12 UI | Hiện lỗi; cho nhập lại/gửi lại nếu endpoint cho phép | D2 yes/D3 no/D5 no/D7 no → E- | UI error handlers |
| A13 DB/UI | Tạo verified user, xóa OTP, báo thành công, sang login | D7 yes → E+ | `authRoute.js`, `Register.jsx` |

**Cạnh:** I→A1→A2→D1; D1 `[đủ]`→A3, `[thiếu]`→A1; A3→A4→D2; D2 `[có email]`→A12, `[chưa có]`→A5→A6→D3; D3 `[mail OK]`→A7→A8→D4; D3 `[mail lỗi]`→A12; D4 `[đủ 6 số]`→A9→D5; D4 `[không đủ]`→A7; D5 `[OTP đúng]`→A10→D6; D5 `[sai/thiếu/hết hạn]`→A12; D6 `[đúng điều kiện]`→A11→D7; D6 `[sai]`→A10; D7 `[hợp lệ]`→A13→E+; D7 `[không hợp lệ]`→A12→E- hoặc quay lại input theo thao tác UI.

**Vẽ/kiểm:** bố trí lane theo thứ tự trên; SMTP ở ngoài cùng phải. D1/D4/D6 nhánh lỗi quay lại form cùng lane; lỗi API A12 ở đáy lane UI; không thêm “gửi link kích hoạt”. Mọi node trên có ít nhất một cạnh vào/ra; D2, D3, D5, D7 có đủ guard.

## UC02a — Đăng nhập

**Làn:** Người dùng → Login UI/localStorage → Auth API/Session DB → Socket/Admin window. **Trước:** account tồn tại; **sau:** phiên 7 ngày/JWT hoặc từ chối.

| ID/lane | Activity; input → output | Cạnh vào → ra | Evidence |
|---|---|---|---|
| A1 User | Nhập email/password, đồng ý điều khoản | I→A2 | `Login.jsx` |
| D1 UI | Điều khoản được chấp thuận? | yes→A2; no→A9 | `Login.jsx` |
| A2 UI | POST login | D1 yes→A3 | `Login.jsx` |
| A3 API | Tìm user | A2→D2 | `authRoute.js` login |
| D2 API | User tồn tại? | yes→D3; no→A9 | 400 |
| D3 API | Account active? | yes→D4; no→A9 | 403 |
| D4 API | Password đúng? | yes→A4; no→A9 | bcrypt compare |
| A4 API/DB | Tạo session + ký JWT | D4 yes→A5 | AuthSession, JWT |
| A5 UI | Lưu token/user; sync socket/events | A4→D5 | Login/auth service |
| D5 UI | Role staff/manager/admin? | yes→A6; user→A7 | `Login.jsx` |
| A6 UI/window | Handoff mở admin; popup blocked thì hiện hướng mở thủ công | D5 yes→E+ | `admin/main.jsx` |
| A7 UI | Điều hướng home sau timeout | D5 no→E+ | `Login.jsx` |
| A9 UI | Hiện lỗi/đóng popup | D1 no hoặc D2/D3/D4 no→E- hoặc A1 | `Login.jsx` |

**Cạnh:** I→A1→D1; D1 `[đồng ý]`→A2→A3→D2; D1 `[không]`→A9. D2 `[có]`→D3, `[không]`→A9; D3 `[active]`→D4, `[inactive]`→A9; D4 `[đúng]`→A4→A5→D5, `[sai]`→A9; D5 `[nhân viên/quản trị]`→A6, `[user]`→A7; A6/A7→E+; A9 `[cho thử lại]`→A1, `[dừng]`→E-.

**Bố cục/check:** lanes User/UI/API/DB/Admin window (Socket.IO nằm trong lane system hoặc hệ thống phụ); success dưới cùng, authentication failures gom tại A9. Căn cứ: `Login.jsx`, `authRoute.js`, `authSessionModel.js`, `authMiddleware.js`, `admin/main.jsx`.

## UC02b — Đăng xuất

**Làn:** Người dùng → Auth client/UI → Auth API/Session DB → Socket.IO.

| ID/lane | Activity; input → output | Cạnh vào → ra | Evidence |
|---|---|---|---|
| A1 User | Chọn logout | I→A2 | Header/Profile |
| A2 Client | Gọi POST logout | A1→A3 | `auth.js` |
| A3 API | verify token, tìm session jti | A2→D1 | `authRoute.js` |
| D1 API | Session còn hiệu lực? | yes→A4; 401→A5; 503→A8 | logout route |
| A4 API/DB | Set revokedAt | D1 yes→A6 | `AuthSession.updateOne` |
| A6 Socket | Ngắt socket session | A4→A5 | disconnectSockets |
| A5 Client | Xóa local token/user/address, sync socket/events | 401 hoặc sau A6→A7 | `auth.js` |
| A7 UI | Thông báo, điều hướng home | A5→E+ | Header/Profile |
| A8 UI | Báo lỗi, giữ local session | D1 server error→E- | catch handlers |

**Cạnh:** I→A1→A2→A3→D1; D1 `[session found]`→A4→A6→A5; `[401/no match]`→A5; `[lỗi revoke]`→A8; A5→A7→E+; A8→E-.

**Bố cục/check:** API 401 là nhánh client-cleanup, không phải thất bại cuối; 503 giữ token; chỉ gọi `A4→A6` khi session đã revoke. Căn cứ: `client/src/services/auth.js`, `Header.jsx`, `Profile.jsx`, `authRoute.js`, `authSessionModel.js`.

## UC03 — Khôi phục mật khẩu

**Làn:** Người dùng → ForgotPassword UI → Auth API/DB → SMTP. **Kết quả:** password mới hoặc reject.

| ID/lane | Activity; input → output | Cạnh vào → ra | Evidence |
|---|---|---|---|
| A1 User/UI | Nhập email, normalize | I→A2 | `ForgotPassword.jsx` |
| A2 API | Kiểm email và rate limit | A1→D1 | send-otp route/helper |
| D1 API | Email hợp lệ/tồn tại, quota còn? | yes→A3; no→A9 | 400/429 |
| A3 API | Sinh/lưu OTP 5 phút | D1 yes→A4 | `authRoute.js` |
| A4 SMTP | Gửi mail reset | A3→D2 | `mailService.js` |
| D2 API | Mail gửi được? | yes→A5; no→A9 | catch |
| A5 User/UI | Nhập OTP | D2 yes→A6 | `ForgotPassword.jsx` |
| A6 UI | Kiểm length 6 | A5→D3 | local |
| D3 UI | Sáu chữ số? | yes→A7; no→A5 | local |
| A7 API | Verify OTP, expiry, failedAttempts | D3 yes→D4 | verify route |
| D4 API | Correct? | yes→A8; no/còn lượt→A9; attempt 5→A10 | reset helper |
| A8 User/UI | Nhập mật khẩu mới/confirm | D4 yes→D5 | `ForgotPassword.jsx` |
| D5 UI | length≥6 và confirm match? | yes→A11; no→A8 | local |
| A11 API | Reverify OTP, find user, hash/save, delete OTP | D5 yes→D6 | reset route |
| D6 API | Save OK? | yes→A12; no→A9 | route |
| A9 UI | Hiện lỗi/giới hạn; cho sửa/thử lại theo bước | D1/D2/D4/D6 fail→E- or A1/A5/A8 | UI |
| A10 API/UI | Xóa OTP khi lần sai thứ 5, yêu cầu OTP mới | D4 fifth wrong→E- | helper |
| A12 UI | Báo thành công, sang login | D6 yes→E+ | UI |

**Cạnh:** I→A1→A2→D1; D1 yes→A3→A4→D2; D1 no→A9. D2 yes→A5→A6→D3; no→A9. D3 yes→A7→D4; no→A5. D4 correct→A8→D5; wrong before max→A9→A5; fifth wrong→A10→E-; expired/missing→A9. D5 yes→A11→D6; no→A8. D6 yes→A12→E+; no→A9.

**Bố cục/check:** lỗi gửi email ở đầu flow, sai OTP quay về OTP, sai password form quay về A8; rate-limit end riêng; không vẽ SMTP làm lane xác minh. Căn cứ: `ForgotPassword.jsx`, auth routes, `passwordResetOtp.js`, `mailService.js`.

## UC04 — Xác minh OTP email (không có tờ độc lập)

**Làn:** Khách hàng → Registration/ForgotPassword UI → Auth API → SMTP (chỉ gửi). **Activity:** sử dụng các node UC01 A5–A9 và UC03 A3–A7. **Cạnh:** người dùng gửi email→API tạo OTP→SMTP gửi→người dùng nhập→API so mã/hạn→[đúng] tiếp tục UC01/UC03; [sai/hết hạn] quay nhập/nhận lỗi; [reset sai lần thứ năm] xóa OTP và kết thúc. Vẽ lại riêng sẽ nhân đôi hai flow đã có; do đó không phải diagram nghiệp vụ riêng. Căn cứ `Register.jsx`, `ForgotPassword.jsx`, `authRoute.js`.

## UC05a — Xem hồ sơ

**Làn:** Khách hàng → Profile UI → Auth API/DB. **Cạnh:** I→A1 mở `/profile`→A2 GET `/auth/profile`+token→D1 token/session/user hợp lệ? `[yes]`→A3 trả user không password→A4 render name/email/phone→E+; `[no]`→A5 trả 401/503/404→A6 toast “Không tải được thông tin”→E-. Không có edit profile trong UI. Căn cứ: `Profile.jsx`, `authRoute.js`, `authMiddleware.js`.

| Node | Lane | Vào | Ra/guard |
|---|---|---|---|
| A1 | Khách hàng | I | A2 |
| A2 | UI | A1 | D1 |
| D1 | API | A2 | yes A3 / no A5 |
| A3 | API/DB | D1 yes | A4 |
| A4 | UI | A3 | E+ |
| A5 | API | D1 no | A6 |
| A6 | UI | A5 | E- |

## UC05b — Đổi mật khẩu cá nhân

**Làn:** Khách hàng → Profile UI → Auth API/DB. **Cạnh:** I→A1 nhập cũ/mới/confirm→D1 confirmation trùng? `[no]`→A2 toast, quay A1; `[yes]`→A3 PUT `/auth/change-password`→D2 user/session valid? `[no]`→A6; `[yes]`→D3 current password correct? `[no]`→A6; `[yes]`→A4 hash/save→A5 success, clear inputs→E+; A6 hiện API error→E- hoặc thử lại A1. Backend không revoke session và không áp quy tắc ≥6 tại endpoint này. Căn cứ: `Profile.jsx`, `authRoute.js`, `authMiddleware.js`.

## UC06 — Quản lý địa chỉ giao hàng đã lưu

**Làn:** Customer → Checkout/Address UI → Address API/User DB → Photon → Browser Geolocation. Bắt đầu mở checkout; kết thúc địa chỉ list/selection lưu hoặc lỗi. Xem phân nhánh CRUD đầy đủ ở [UC06](02-online-activity.md#uc06--quản-lý-địa-chỉ-giao-hàng-đã-lưu).

| ID | Lane / activity | Incoming → outgoing / guard | Evidence |
|---|---|---|---|
| A1 | Customer mở checkout | I→A2 | `Checkout.jsx` |
| A2 | UI GET addresses/settings | A1→D1 | `Checkout.jsx` |
| D1 | API load OK? | yes→A3; no→A10 | UI catch |
| A3 | Chọn saved/default/verified address | D1 yes→D2 | `Checkout.jsx` |
| D2 | Action? | add/edit→A4; set default/delete→A7; done→E+ | address controls |
| A4 | Nhập form/tìm hoặc lấy vị trí | D2 add/edit→A5 | form/picker |
| A5 | Kiểm tọa độ/geocode | A4→D3 | Photon/geolocation |
| D3 | Valid? | yes→A6; no→A10 hoặc A4 | route/form |
| A6 | POST/PATCH save | D3 yes→D4 | `addressRoute.js` |
| A7 | PATCH default hoặc DELETE | D2 action→A8 | `addressRoute.js` |
| A8 | API cập nhật default/fallback | A7→D4 | route |
| D4 | Persistence success? | yes→A9; no→A10 | API |
| A9 | Reload/toast/update selected id | D4 yes→A3/E+ | Checkout |
| A10 | Báo lỗi giữ form | failure→A4/E- | component catches |

**Edges bổ sung:** `A4→A5→D3`; D3 `[Photon/location hợp lệ]→A6`, `[không hợp lệ]→A10`; A6/A8→D4; D4 `[saved]→A9`, `[error]→A10`; A9 `[tiếp tục edit]→A3`, `[hoàn tất]→E+`; địa chỉ default bị xóa thì API chọn địa chỉ còn lại đầu tiên. Không có fork. Căn cứ: `Checkout.jsx`, `DeliveryAddressForm.jsx`, `AddressLocationPicker.jsx`, `addressRoute.js`, `geocodingService.js`.

## UC07 — Tra cứu thực đơn và khuyến mãi

**Làn:** Customer → Catalog UI → Product API/DB → Socket.IO. **Cạnh:** I→A1 mở category→A2 set search/sort/page→A3 GET list→D1 có kết quả? `[yes]`→A4 render card/pagination→D2 chọn detail? `[yes]`→A5 GET detail→D3 exists? yes A6 render / no A8 404; `[no]` D1→A7 empty state. Sự kiện `catalog:changed`→A3 refresh. Lỗi list/detail→A8 error/log→E-. Căn cứ: `Pizza.jsx`, `ProductCard.jsx`, `ProductDetail.jsx`, `productRoute.js`, `productModel.js`, `useRealtimeRefresh.js`.

| Node | Lane | Incoming | Outgoing |
|---|---|---|---|
| A1/A2 | Customer/UI | I→A1→A2 | A2→A3 |
| A3 | UI/API | A2 hoặc realtime | D1 |
| D1 | UI | A3 | yes A4; no A7 |
| A4 | UI | D1 yes | D2 |
| D2 | Customer/UI | A4 | detail A5; browse end E+ |
| A5 | UI/API | D2 detail | D3 |
| D3 | API | A5 | yes A6; no/error A8 |
| A6/A7 | UI | D3/D1 | E+ |
| A8 | UI | D3 | E- |

## UC08 — Quản lý giỏ hàng

**Làn:** Customer → Product/Cart UI → Cart API + Product/Cart DB. **Bắt đầu:** thêm/xem/cập nhật/xóa. **Kết thúc:** giỏ phản ánh kết quả hoặc thao tác bị từ chối.

| ID | Hoạt động | Incoming → outgoing / guard | Evidence |
|---|---|---|---|
| A1 | Chọn product/size/quantity | I→D1 | `ProductDetail.jsx` |
| D1 | UI size/quantity hợp lệ? | no→A1; yes→A2 | component |
| A2 | POST `/cart` | D1 yes→A3 | `cartRoute.js` |
| A3 | API validate auth/product/size/stock, current price, merge/create | A2→D2 | route |
| D2 | API accepts? | yes→A4; no→A9 | route 400/404 |
| A4 | GET/render cart; select rows/qty | D2 yes→D3 | `ShoppingCart.jsx` |
| D3 | Action add/update/remove/clear/checkout? | update→A5; remove/clear→A6; checkout→D4; view→E+ | UI controls |
| A5 | PUT quantity | D3 update→A7 | cart route |
| A6 | DELETE row/clear | D3 delete→A7 | route |
| A7 | Validate and persist mutation | A5/A6→D5 | route |
| D5 | Updated? | yes→A4; no→A9 | API result |
| D4 | Any selected item? | yes→A8; no→A9 | UI |
| A8 | Save checkoutItems/navigate checkout | D4 yes→E+ | `ShoppingCart.jsx` |
| A9 | Show error/toast/optional undo | D2/D5 fail or D4 no→A4/E- | UI handlers |

**Edges:** I→A1→D1; D1 `[invalid]`→A1; `[valid]`→A2→A3→D2; D2 `[accepted]`→A4; `[reject]`→A9; A4→D3; D3 `[update]`→A5→A7, `[delete]`→A6→A7, `[checkout]`→D4, `[view]`→E+; A7→D5; D5 `[success]`→A4, `[failure/stock conflict]`→A9; D4 `[has selection]`→A8→E+, `[empty]`→A9. Undo after delete invokes add/restore path within its 7-second window. No all-or-nothing transaction established for multiple independent cart requests. Căn cứ: `ProductDetail.jsx`, `ShoppingCart.jsx`, `cartRoute.js`, `cartModel.js`.

## UC09 — Tính phí giao hàng

**Làn:** Customer → Cart/Checkout UI → Delivery API/service → Photon → OSRM. **Cạnh:** I→A1 load address/settings→A2 select verified saved address→A3 POST quote→D1 address/settings exist? no A8; yes A4 Photon reverse verify→D2 verified? no A8; yes A5 OSRM route→D3 route available? `[no route]` A8 422; `[service fail]` A8 503; `[yes]` A6 compute km/fee→A7 display quote/enable checkout→E+. API recalc quote again at order create (UC10), not trust UI amount. Căn cứ: `ShoppingCart.jsx`, `Checkout.jsx`, `deliveryRoute.js`, `deliveryService.js`, `geocodingService.js`.

| Node | Lane | In | Out |
|---|---|---|---|
| A1–A3 | UI/Customer | I→A1→A2→A3 | A3→D1 |
| D1/A4/D2 | API/Photon | D1 yes→A4→D2 | no→A8; yes→A5 |
| A5/D3 | OSRM/Service | A5→D3 | available→A6; no route/error→A8 |
| A6/A7 | Service/UI | D3 yes→A6→A7 | E+ |
| A8 | UI | denied/error | E- |

## UC10 — Đặt hàng trực tuyến

**Làn:** Customer → Checkout UI → Order API/Order+Cart DB → Delivery/stock service. **Kết quả:** COD pending order hoặc chuyển thanh toán MoMo; reject giữ người dùng ở checkout.

| ID | Hoạt động / lane | Incoming → outgoing/condition | Evidence |
|---|---|---|---|
| A1 | Chọn address/quote/items/note/payment (Customer/UI) | I→D1 | `Checkout.jsx` |
| D1 | Có địa chỉ, quote, item không? | yes→A2; no→A9 | UI guards |
| A2 | POST checkout + idempotency key (UI) | D1 yes→A3 | `Checkout.jsx` |
| A3 | Validate token/key/method/payload/address/cart/product/size (API) | A2→D2 | `orderRoute.js` |
| D2 | Request checks pass? | yes→A4; no→A9 | 400/404/409 |
| A4 | Reprice, recalc delivery, stock/recipe precheck; create order snapshot | D2 yes→D3 | order route |
| D3 | Payment method? | COD→A5; MoMo→A6 | API branch |
| A5 | Finalize stock/remove ordered cart items | D3 COD→D4 | `finalizeOrder` |
| D4 | finalize succeeds? | yes→A7; no→A9 | stock errors |
| A6 | Hand off payment creation to UC11 | D3 MoMo→A8 | momo service |
| A7 | Return success/toast/navigate my-orders | D4 yes→E+ | `Checkout.jsx` |
| A8 | Display QR/result route or payment error per UC11 | A6→E+/E- | `OrderResult.jsx` |
| A9 | Display response error, retain checkout | D1/D2/D4 fail→E- | catch |

**Cạnh:** I→A1→D1; D1 `[conditions met]`→A2→A3→D2; D1 `[missing]`→A9; D2 `[valid]`→A4→D3; `[invalid/idempotency conflict/stock shortage]`→A9; D3 `[COD]`→A5→D4; `[MoMo]`→A6→A8; D4 `[finalized]`→A7→E+, `[error]`→A9→E-; A8 target result determined by UC11. No ingredient stock reservation during precheck. Căn cứ: `Checkout.jsx`, `orderRoute.js`, `checkoutIdempotency.js`, `deliveryService.js`.

## UC11 — Thanh toán MoMo và IPN

**Làn:** Order caller (online/POS) → Order API → MoMo service → MoMo → DB/UI. **Cạnh:** Initial payment create→A1 build/sign request→A2 POST MoMo→D1 create result; `[failure/unknown]`→A8 result error; `[success]`→A3 save pay URL/QR and return→A4 display/poll/read result. Independently, IPN callback→A5 verify HMAC→D2 signature valid? no→A8; yes→A6 find order→D3 exists/paid? missing→A8, already paid→A9 duplicate ack, otherwise→D4 resultCode success? yes→A7 finalize stock/set paid+confirmed/store transaction/consume+emit; no→A10 set failed. A7/A10→A11 API acknowledgement→final. Return redirect query is not payment confirmation; Result page GETs order and branches on persisted `paymentStatus`. Căn cứ: `momoService.js`, `orderRoute.js` online+POS payment/IPN/return, `Checkout.jsx`, `OrderResult.jsx`, `Pos.jsx`.

**Node checklist:** A1/A2 API/service; A3 DB; A4 UI; A5 IPN/Auth; A6 DB; A7/A10 order DB+stock; A8 API/UI error; A9 duplicate acknowledgement; A11 callback response. D1, D2, D3, D4 must all carry guards. Separate creation and callback as partitions of one diagram; do not model MoMo return URL as proof of payment.

## UC12 — Theo dõi đơn hàng của tôi

**Làn:** Customer → MyOrders/OrderResult UI → Order API/DB → Socket.IO. **Cạnh:** I→A1 GET own orders→D1 fetch success? no→A8 UI error/log; yes→A2 render/filter tabs→D2 user opens detail? yes→A3 GET order by ID→D3 allowed owner/staff? no→A8 (403/404); yes→A4 render order/payment status→E+. While screen active, socket event `order_status_updated`/`order_info_updated`→A5 toast→A6 reload own orders→A2. No event → A2 waits/remains; initial route may enter A3 from OrderResult with `orderId`. Căn cứ: `MyOrders.jsx`, `OrderResult.jsx`, `orderRoute.js`, `useRealtimeRefresh.js`, `socket.js`.

**Layout/check:** event path should be drawn as loop to refresh, not fork unless modeling an asynchronous event partition; leave event-listener as separate trigger. Lane API enforces owner; database response excludes unrelated orders. List error logging and detail missing behavior are UI-specific; don't invent retry button.

## UC13 — Hủy đơn của tôi

**Làn:** Customer → MyOrders UI → Order API + stock/consumption → Socket.IO. **Cạnh:** I→A1 load own order→D1 status pending? no→E+ (no cancel action); yes→A2 choose reason→D2 custom reason? yes→A3 enter text, no→A4 confirm; A3→A4→A5 PATCH cancel→A6 verify order/owner/status/payment→D3 allowed? no→A9 error; yes→A7 set cancelled/reason/time + revert consumption/restore deducted stock→A8 save+emit→A10 toast/reload→E+. Any service/API error→A9→E-. Căn cứ: `MyOrders.jsx`, `orderRoute.js` cancel route, `ingredientConsumptionService.js`.

## UC14 — Xử lý đơn cửa hàng

**Làn:** staff/manager/admin → Orders UI → Order API/DB + consumption/stock → Socket.IO. **Cạnh:** I→A1 GET all orders→D1 authorized? no→A9; yes→A2 filter/search/select→A3 GET detail→D2 exists/view allowed? no→A9; yes→A4 select new status→A5 PUT status→D3 valid existing order/status? no→A9; yes→A6 status branch: cancelled→A7 revert; confirmed/shipping/done→A8 consume; pending→A10 assert not reverted. A7/A8/A10→D4 consumption result; config error→A11 warning continue; shortage/other error→A9 409; valid→A12 save status/restore stock if cancelled→A13 emit customer update if non-POS→A14 refresh/toast→E+. No transition-order rule is enforced. Căn cứ: `Orders.jsx`, `OrderDetail.jsx`, `orderRoute.js`, `ingredientConsumptionService.js`.

## UC15 — Tạo đơn bán tại POS

**Làn:** Staff/Manager/Admin → POS/localStorage → Order API/DB+stock/consumption → MoMo. **Cạnh:** I→A1 open/tab→A2 fetch products→A3 select/edit rows→D1 stock/tab valid? no→A3; yes→A4 payment method/empty decision. Empty→A9; cash→A5 POST POS; MoMo→A6 POST POS+create QR. API validation→D2; invalid/shortage→A9; valid→A7 save pending order; cash sets paid→A8 stock+ingredient consumption; shortage→A10 cancel+restore+409; configuration warning→A11 continue; MoMo→A12 poll order until IPN paid/failed; paid→A13 allow done action; failed→A9/pending; A13 PUT status done→D3 success? yes→A14 mark tab complete; no→A9. Căn cứ: `Pos.jsx`, `PosLayout.jsx`, `orderRoute.js`, `momoService.js`.

## UC16a — Tra cứu đơn POS

**Làn:** staff/manager/admin → OrderSearch UI → Orders API/DB. **Cạnh:** I→A1 GET POS orders→D1 success? no A6 error; yes A2 filter ID/name/phone→A3 choose order→A4 show items/payment/receipt→D2 print? yes A5 browser print→A4; no→E+. Date/channel fields không nối tới filter; Hoàn trả button không có handler, không tạo Activity. Căn cứ `OrderSearch.jsx`, `orderRoute.js`.

## UC16b — Sổ quỹ POS

**Làn:** staff/manager/admin → Cashbook UI → Orders API/DB. **Cạnh:** I→A1 GET POS orders→D1 error A7; success A2 search/date filter→A3 calculate derived totals→A4 select voucher/detail; `[create voucher/upload]` không có handler trong code, nên dừng/ghi chú disabled, không vẽ xử lý thành công. A3→A5 render income/zero-valued other accounts/closing balance→E~. No ledger model/API. Căn cứ `Cashbook.jsx`, `orderRoute.js`.

## UC17a — Dashboard

**Làn:** staff/manager/admin → Dashboard UI → Dashboard API/DB. **Cạnh:** I→A1 GET stats→D1 stats received? yes A2 render KPIs/chart/latest orders; no A3 remain loading/log→E~. Event `dashboard:changed`→A1 reload. Căn cứ `Dashboard.jsx`, `dashboardRoute.js`.

## UC17b — Report

**Làn:** staff/manager/admin → Report UI → Orders API/DB. **Cạnh:** I→A1 GET all orders→A2 choose period/group→A3 apply client filters→A4 aggregate metrics/charts/top products→D1 fetch data? yes render A5; no use available empty data A5→E~. Filter period branches today/7/30/month, with code semantics described in `03-store-activity.md`. Cancelled excluded from most metrics but included cancellation denominator. Căn cứ `Report.jsx`, `orderRoute.js`.

## UC18 — Xem tồn kho và lịch sử giao dịch

**Làn:** staff/manager/admin → Inventory UI → Inventory API/DB. **Cạnh:** I→A1 GET stats→D1 success? yes A2 render; no A8. A2→D2 choose ingredients/history; ingredients→A3 query filters→A4 list→D3 detail? yes A5 GET detail/recent 10 transactions→A6 render; no E+. history→A7 GET filtered transaction list→A6 render. Errors→A8. No data mutation. Căn cứ `Inventory.jsx`, `IngredientsTab.jsx`, `IngredientDetailModal.jsx`, `HistoryTab.jsx`, `inventoryRoute.js`.

## UC19 — Ghi nhận giao dịch kho

**Làn:** staff/manager/admin → StockModal → Inventory API → Ingredient/Transaction DB. **Cạnh:** I→A1 choose import/export/adjust→D1 adjust? if staff→A8 forbidden/hidden; admin/manager→A2. Import/export→A2 enter positive amount; adjust→A3 enter target/reason. A2/A3→A4 POST transaction→D2 ingredient exists/active and values valid? no→A9; yes→D3 sufficient stock/atomic update? no→A9 conflict; yes→A5 write transaction→D4 write success? yes A6 return+refresh→E+; no rollback stock→A9→E-. Căn cứ `StockModal.jsx`, `inventoryRoute.js`, `stockTransactionModel.js`.

## UC20 — Phiếu nhập kho

**Làn:** staff/manager/admin → Receipts UI/Form → Receipt API + Supplier/Ingredient/Receipt/Transaction DB. **Cạnh:** I→A1 list/get detail→D1 action list/new/edit/confirm/cancel; new→A2 fill supplier/date/lines/request ID→D2 validations pass? no A9; yes A3 create draft→D3 immediate confirm requested? no A10 saved draft; yes A4 confirm→D4 eligible? yes A5 processing/add each line once/write import txn→A6 confirmed; no A9. Edit/cancel only draft, staff own draft guard; status violations→A9. Repeat request ID returns existing receipt. Căn cứ `ReceiptsTab.jsx`, `ReceiptForm.jsx`, `receiptActions.js`, `stockReceiptRoute.js`, model.

## UC21a — Nguyên liệu

**Làn:** Admin/Manager write, Staff read → Inventory UI → Inventory API/Ingredient DB/Transaction DB. **Cạnh:** I→A1 list/query→D1 action read/create/edit/status; create/edit→A2 validate name/unit/qty/price/duplicate→D2 valid? no A8; yes A3 persist; create positive opening stock additionally writes import transaction→A4 show/refresh. Status→A5 PATCH status→A4. Quantity is not editable in generic edit; deletion is deactivation. Căn cứ `IngredientsTab.jsx`, `IngredientFormModal.jsx`, inventory routes.

## UC21b — Nhà cung cấp

**Làn:** Admin/Manager write, Staff read → Supplier UI → Supplier API/DB. **Cạnh:** I→A1 GET list/details→D1 read or create/edit/status; write→A2 validate unique required name/phone/email→D2 valid? no A7; yes A3 persist/toggle active→A4 refresh/stats→E+; inactive supplier cannot be selected in new receipt. Căn cứ `SupplierFormModal.jsx`, Supplier tab/route.

## UC21c — Công thức

**Làn:** Admin/Manager → Recipe UI → Recipe API + Product/Ingredient/Recipe DB. **Cạnh:** I→A1 choose product→A2 GET recipe and ingredients→A3 edit lines→D1 save/delete/cancel; save→A4 validate size/distinct active ingredients/positive compatible quantities→D2 valid? no A8 field errors; yes A5 PUT upsert→A6 show cost/stock/warnings; delete→A7 DELETE→A6. Recipe list UI endpoint bug is noted; do not route list display through `/recipes/overview` unless implementation is fixed. Căn cứ `RecipeEditorModal.jsx`, `RecipesTab.jsx`, `recipeRoute.js`.

## UC22 — Sản phẩm và khuyến mãi

**Làn:** Admin/Manager → Product/Promotion UI → Product API/Product DB → catalog event. **Cạnh:** I→A1 GET list→A2 choose create/edit/promotion/delete; create/edit loads categories→A3 enter product/image/size/prices/promotion→A4 POST/PUT→D1 authorized/data valid? no A8; yes A5 persist/emit catalog-change→A6 refresh. Promotion form updates product promotion fields; positive value saves, blank/nonpositive clears; active window checked by model. Delete→A7 API delete→D1. Category CRUD UI not found; exclude its create/edit activity. Căn cứ `Products.jsx`, `AddProduct.jsx`, `EditProduct.jsx`, Promotion screens, product/category routes.

## UC23 — Nhân viên

**Làn:** Manager/Admin → Staff UI → Employee API/User DB. **Cạnh:** I→A1 GET staff list→A2 action create/edit/delete/detail; create→A3 enter fields/role→D1 manager role? force staff; admin may staff/manager→A4 POST; edit→A5 GET detail/change fields→A6 PUT; delete→A7 DELETE; server checks target/self/role/unique email→D2 permitted? yes A8 refresh; no A9 error. Password reset API không có nút/UI được xác minh. Căn cứ `Staff.jsx`, `AddStaff.jsx`, `EditStaff.jsx`, `employeeRoute.js`.

## UC24 — Gán vai trò

**Làn:** Admin → Permissions UI → Employee API/User DB. **Cạnh:** I→A1 GET employees→A2 select employee/role staff|manager→A3 PUT role→D1 target exists/not admin/role allowed? no A5 400/403/404; yes A4 save+omit password→A6 refresh/list result→E+. Căn cứ `Permissions.jsx`, `employeeRoute.js`.

## UC25 — Tài khoản

**Làn:** Admin → Account UI → Account API/User DB. **Cạnh:** I→A1 GET list/detail→A2 action create/edit/status/password; create→A3 validate name/email/password/role unique→A4 POST; update→A5 PUT; status→A6 toggle active (self-deactivate prohibited); password→A7 validate >=6 then PUT; results→D1 API accepts? yes A8 refresh/toast; no A9 error→E-. List/detail strip password/OTP. Căn cứ `Account.jsx`, `accountRoute.js`.

## UC26 — Cấu hình giao hàng

**Làn:** Admin → DeliverySettings UI → Delivery API/DB → Photon. **Cạnh:** I→A1 GET settings→D1 configured? no A2 unconfigured form; yes A3 populate settings. Admin edits/selects location/fees→A4 PUT→A5 auth+coordinate/address/base fee≥0 integer/km fee>0 integer check→D2 valid? no A8; yes A6 Photon reverse-geocode→D3 verified? no A8; yes A7 upsert→A9 success/reload→E+. Public read when absent returns configured:false. Căn cứ `DeliverySettings.jsx`, `RestaurantLocationMap.jsx`, `deliveryRoute.js`, settings model, geocoding service.

## UC27a — Tiêu thụ/hoàn tác tự động

**Làn:** Order actor/API → Order API → Consumption service → Recipe/Ingredient/Transaction/Order DB. **Cạnh:** I order status request→A1 validate and inspect status→D1 cancelled? yes A2 revert marked consumption/restore→A8 save; confirmed/shipping/done→A3 load active recipe/convert aggregate→D2 missing recipe? yes A4 warning/no deduction→A8; invalid config→A9 fail; enough stock? no A10 shortage/no partial write; yes A5 atomic deduction+export tx+markers→A8 save status. A9/A10 stop status update with error except configuration warning cases explicitly tolerated by caller; MoMo IPN catches/logs consumption separately. Căn cứ `ingredientConsumptionService.js`, `orderRoute.js`, models.

## UC27b — Theo dõi và retry consumption

**Làn:** Staff/Manager/Admin → Inventory/Order UI → Consumption API/DB. **Cạnh:** I→A1 GET list/summary→A2 select order→A3 GET detail→A4 render→D1 retry selected? no E+; yes A5 POST retry→D2 role/order status eligible (confirmed/shipping/done)? no A9; yes D3 already deducted/reverted? yes A9; no A6 validate recipe/stock→D4 shortage/config? error A9; available A7 perform idempotent deduction/record→A8 reload detail/toast→E+. Căn cứ `ConsumptionsTab.jsx`, `ConsumptionDetailModal.jsx`, `OrderConsumptionPanel.jsx`, `consumptionRoute.js`, service/model.

## UC28 — Mua lại

Đây là flow mới bổ sung sau rà soát mã. Xem Activity registry/cạnh đầy đủ và bảng kiểm ở [UC28](02-online-activity.md#uc28--mua-lại-đơn-hàng): `I→A1→A2→A3[D product ref]→A4 POST /cart→A5[D API]→A6[loop]→A7→A8→E+`; thiếu product bỏ qua; request lỗi→A9→E-. Add tuần tự, có thể thành công một phần, không có rollback.

## UC29 — Sửa đơn pending

Flow mới phát hiện qua nút “Sửa đơn”. Xem registry/cạnh/bảng kiểm đầy đủ tại [UC29](02-online-activity.md#uc29--sửa-thông-tin-đơn-hàng-của-tôi): `I→A1→A2→A3→A4→A5 PATCH→A6[D owner+pending]→A8[D address changed]`; đổi address gọi API verify Photon/OSRM, recompute snapshot/fee/total; không đổi thì lưu name/phone/note; emit info update. Non-owner/not pending/address/service failure → error; giữ form.

## Kiểm tra kết thúc và thiếu hụt

- Tờ diagram được lập danh sách: 35. UC01–UC29 đã có Activity/Decision IDs; UC04 được gắn vào hai flow OTP hiện có nên không duplicate.
- Các nút D có nhánh được ghi guard; vòng lặp chính: UC01 nhập lại OTP/form; UC02 login retry; UC03 OTP retry; UC06 quản lý list; UC07 search/realtime; UC08 giỏ; UC15 poll; UC28 duyệt items.
- Không sử dụng include/extend/generalization, không cần Fork/Join cho các chuỗi request tuần tự mô tả ở đây.
- Nơi UI chưa được xác nhận/không wired đã được giới hạn trong UC05 update profile, UC16 controls/ledger, UC21 recipe list/category CRUD, UC22 category CRUD và UC23 password reset. Không vẽ các hành động đó như luồng thành công.
- Chưa xác minh trạng thái runtime của dịch vụ ngoài (SMTP, Photon, OSRM, MoMo), cấu hình production, hoặc hành vi lỗi của API ngoài khi chưa được source xử lý cụ thể. Không suy diễn thêm nhánh retry ngoài những gì UI/API triển khai.
