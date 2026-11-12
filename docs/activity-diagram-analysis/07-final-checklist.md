# Checklist tổng kết Activity Diagram Manax

## Coverage chức năng

| UC | Tên chức năng | Trạng thái source | Tờ đã có | Điểm cần lưu ý |
|---|---|---|---|---|
| UC01 | Tạo tài khoản khách hàng | UI/API xác nhận | UC01 | OTP 6 số, OTP 5 phút, tạo user sau verify; gửi mail lỗi có nhánh |
| UC02 | Đăng nhập và đăng xuất | UI/API xác nhận | UC02a, UC02b | Tách hai luồng độc lập |
| UC03 | Khôi phục mật khẩu | UI/API xác nhận | UC03 | Rate limit, 5 lần OTP sai khóa mã |
| UC04 | Xác minh OTP email | Hành vi nằm trong UC01/UC03 | Không có tờ độc lập | Không nhân đôi quy trình gửi/xác minh |
| UC05 | Xem hồ sơ và đổi mật khẩu | UI xác nhận hai phần | UC05a, UC05b | API update-profile chưa thấy UI gọi |
| UC06 | Quản lý địa chỉ giao hàng đã lưu | UI/API xác nhận | UC06 | Photon/geolocation; default/deletion fallback |
| UC07 | Tra cứu thực đơn và khuyến mãi | UI/API xác nhận | UC07 | Catalog realtime; promotion theo product fields |
| UC08 | Quản lý giỏ hàng | UI/API xác nhận | UC08 | Kiểm tồn/size; có undo xóa 7 giây |
| UC09 | Tính phí giao hàng | UI/API xác nhận | UC09 | Photon reverse lookup, OSRM route |
| UC10 | Đặt hàng trực tuyến | UI/API xác nhận | UC10 | COD và handoff MoMo; idempotency; server repricing |
| UC11 | Thanh toán MoMo | API/IPN và UI xác nhận | UC11 | Chữ ký, pending/paid/failed, duplicate callback |
| UC12 | Theo dõi đơn hàng của tôi | UI/API/Socket xác nhận | UC12 | Chủ đơn/role guard; event realtime |
| UC13 | Hủy đơn hàng của tôi | UI/API xác nhận | UC13 | Chỉ pending và chưa paid; restore stock/revert |
| UC14 | Xử lý đơn hàng cửa hàng | UI/API xác nhận | UC14 | Backend không enforce transition sequence |
| UC15 | Tạo đơn bán tại POS | UI/API xác nhận | UC15 | cash/MoMo, polling/IPN, consumption |
| UC16 | Tra cứu đơn POS và sổ quỹ | UI/API một phần | UC16a, UC16b | Hoàn trả/Tạo phiếu/upload không có handler; không có ledger riêng |
| UC17 | Dashboard và report | UI/API xác nhận | UC17a, UC17b | Revenue không lọc unpaid; report 7/30 day code không có lower bound |
| UC18 | Xem tồn kho/lịch sử | UI/API xác nhận | UC18 | Read-only |
| UC19 | Ghi nhận giao dịch kho | UI/API xác nhận | UC19 | Adjust chỉ manager/admin; transaction-log fail rollback |
| UC20 | Quản lý phiếu nhập | UI/API xác nhận | UC20 | Draft→processing→confirmed; idempotent line updates |
| UC21 | Quản lý dữ liệu kho | UI/API xác nhận một phần | UC21a, UC21b, UC21c | RecipesTab list gọi nhầm stock-receipts endpoint |
| UC22 | Sản phẩm/danh mục/khuyến mãi | Product/promotion UI xác nhận; category CRUD UI chưa tìm thấy | UC22 | Promotion là product field; không vẽ category CRUD thành thao tác UI |
| UC23 | Quản lý nhân viên | UI/API xác nhận | UC23 | API reset mật khẩu riêng chưa thấy UI gọi |
| UC24 | Gán vai trò nhân viên | UI/API xác nhận | UC24 | UI endpoint chỉ gán staff/manager, admin-only |
| UC25 | Quản lý tài khoản | UI/API xác nhận | UC25 | Admin-only; status endpoint toggle; cấm self-deactivate |
| UC26 | Cấu hình giao hàng | UI/API xác nhận | UC26 | Admin-only; Photon verify coordinates |
| UC27 | Tiêu thụ nguyên liệu | UI/API xác nhận | UC27a, UC27b | Automatic consume/revert tách manual list/retry |
| UC28 | Mua lại đơn hàng | UI/API xác nhận khi rà sâu | UC28 | Add-to-cart tuần tự, lỗi có thể partial; không tạo order |
| UC29 | Sửa thông tin đơn hàng của tôi | UI/API xác nhận khi rà sâu | UC29 | Owner + pending; chọn địa chỉ mới sẽ tính lại quote |

## Checklist các diagram sheets

Trong bảng dưới, ký hiệu `I/A/D/E` là nút; mỗi chuỗi liệt kê toàn bộ cạnh control-flow chính đã nêu trong [ma trận node/edge](06-node-edge-checklists.md) và tài liệu flow theo nhóm. `→` là mũi tên control-flow, `[guard]` là điều kiện đặt trên cạnh. `E+`, `E-`, `E~` lần lượt là kết thúc thành công, bị từ chối/lỗi, hoàn tất có giới hạn. Các nhánh quay lại/loop được ghi `↺`.

| Tờ | Activity/node và swimlane (theo thứ tự chính) | Nối/guards quan trọng | Nguồn xác minh | Checklist |
|---|---|---|---|---|
| UC01 | I; A1 Customer nhập → A2 UI validate → A3 UI send → A4 API check email → A5 API OTP → A6 SMTP → A7 Customer OTP → A8 UI length → A9 API verify → A10 Customer password → A11 API register → A13 DB create; A12 UI error | I→A1→A2→D1; D1[valid]→A3, [invalid]↺A1; A4→D2[existing]→A12, [new]→A5→A6→D3; D3[ok]→A7→A8→D4; D4[6 digits]→A9→D5[valid]→A10→D6→A11→D7→A13→E+; failed decisions→A12/E- or retry | `Register.jsx`, `authRoute.js`, `mailService.js` | Đã xác minh; tất cả node có cạnh |
| UC02a | I; A1 User credentials → A2 UI POST → A3 API lookup → A4 API session/JWT → A5 UI store/sync → A6 admin handoff or A7 home; A9 error | I→A1→D1[terms]; yes→A2→A3→D2[found]→D3[active]→D4[password]→A4→A5→D5[role]; staff→A6→E+, user→A7→E+; any reject→A9→E-/retry | `Login.jsx`, `authRoute.js`, `AuthSession`, `admin/main.jsx` | Đã xác minh |
| UC02b | I; A1 user logout → A2 client POST → A3 API session verify → A4 revoke DB → A6 socket disconnect → A5 local cleanup → A7 redirect; A8 error | I→A1→A2→A3→D1[found]→A4→A6→A5→A7→E+; D1[401]→A5; [503]→A8→E- | `auth.js`, `authRoute.js`, `AuthSession` | Đã xác minh |
| UC03 | I; A1 email → A2 API rate/existence → A3 OTP → A4 SMTP → A5 enter OTP → A7 verify → A8 password → A11 reset → A12 success; A9/A10 error/lock | I→A1→A2→D1→A3→A4→D2→A5→A6→A7→D4; wrong↺A5 until fifth→A10→E-; correct→A8→D5→A11→D6→A12→E+; rate/mail errors→A9 | `ForgotPassword.jsx`, auth routes, `passwordResetOtp.js` | Đã xác minh |
| UC04 | Không tạo diagram độc lập; nodes UC01 A5–A9 và UC03 A3–A7 | OTP email→SMTP send→user inputs code→API checks match/expiry→[valid] continue; [invalid] retry/error | Register/Forgot UI, `authRoute.js` | Embedded; không thiếu chức năng |
| UC05a | I; A1 open profile → A2 GET profile → D1 auth/user → A3 render data or A5 API error→A6 toast | I→A1→A2→D1[valid]→A3→E+; [invalid]→A5→A6→E- | `Profile.jsx`, auth routes/middleware | Đã xác minh; chỉ đọc |
| UC05b | I; A1 form → D1 confirm → A3 PUT → D2 current password → A4 hash/save → A5 success; A6 error | I→A1→D1[match]→A3→D2[correct]→A4→A5→E+; D1[no]↺A1; D2[wrong]→A6 | `Profile.jsx`, `authRoute.js` | Đã xác minh |
| UC06 | I; A1 load → A2 choose → D2 action → A4 form/geolocation → A5 Photon validate → A6 save OR A7 default/delete → D4 persistence → A9 refresh; A10 error | Load failure→A10; add/edit A4→D3[valid]→A6; invalid↺/error; set-default/delete→A7→A8; success→A9↺A2 or E+; errors→E- | `Checkout.jsx`, address form/picker, `addressRoute.js`, geocoding | Đã xác minh; CRUD alternatives |
| UC07 | I; A1 browse → A2 filters → A3 GET list → D1 results → A4 cards → D2 detail → A5 GET detail → D3 exists → A6 detail/A8 error; A7 empty | I→A1→A2→A3→D1[rows]→A4→D2[detail]→A5→D3[found]→A6→E+; D1[empty]→A7→E+; realtime↺A3; errors→A8→E- | `Pizza.jsx`, product pages/routes/model | Đã xác minh |
| UC08 | I; A1 select item → D1 UI guard → A2 POST → A3 API validate → D2 → A4 render cart → D3 action → A5 update/A6 delete → A7 persist → D5 → A8 checkout; A9 error | invalid UI↺A1; D2 reject→A9; success→A4; update/delete→A7→D5[success]↺A4, [failure]→A9; checkout D4[selection]→A8, [empty]→A9 | `ProductDetail.jsx`, `ShoppingCart.jsx`, `cartRoute.js` | Đã xác minh |
| UC09 | I; A1 load → A2 choose address → A3 quote → D1 address/settings → A4 Photon → D2 verify → A5 OSRM → D3 route → A6 fee → A7 show; A8 error | valid chain→E+; no address/settings/geocode/route/network→A8→E-; order creation recalculates | delivery UI/routes/services | Đã xác minh; external runtime chưa test |
| UC10 | I; A1 checkout data → D1 prerequisites → A2 POST → A3 API checks → D2 → A4 reprice/quote/stock/snapshot → D3 method → A5 COD finalize or A6 MoMo handoff → A7/A8 result; A9 errors | D1/D2 failure→A9; COD A5→D4[ok]→A7→E+ or A9→E-; MoMo→A6→A8 per UC11 | `Checkout.jsx`, `orderRoute.js`, idempotency, delivery service | Đã xác minh |
| UC11 | I payment-create/IPN; A1 sign → A2 MoMo request → D1 → A3 store → A4 UI; A5 verify IPN → D2 → A6 order → D3 duplicate/exist → D4 result → A7 paid/A10 failed → A11 ack; A8 errors/A9 duplicate | D1 fail/unknown→A8; IPN invalid→A8; duplicate paid→A9→A11; success→A7; failure→A10; all end ack/failure | `momoService.js`, `orderRoute.js`, Checkout/OrderResult/POS | Đã xác minh code; external service chưa test |
| UC12 | I; A1 fetch own orders → D1 → A2 render/filter → D2 open → A3 GET detail → D3 owner/role → A4 render; A5 realtime toast→A6 refresh↺A2; A8 error | list error→A8; detail 404/403→A8; successful read→E+; socket event loops refresh | `MyOrders.jsx`, `orderRoute.js`, socket hooks | Đã xác minh |
| UC13 | I; A1 order pending → D1 → A2 reason → A3 optional text → A4 confirm → A5 PATCH → A6 authorize/status/payment → D3 → A7 revert/restore → A8 save/emit → A10 reload; A9 error | not pending→E+ no action; invalid owner/status/paid→A9→E-; valid→A7→A8→A10→E+ | `MyOrders.jsx`, `orderRoute.js`, consumption service | Đã xác minh |
| UC14 | I; A1 list → D1 role → A2 search → A3 detail → A4 status → A5 PUT → D3 validation → A6 branch → A7 revert/A8 consume/A10 pending → D4 → A12 save → A13 emit → A14 refresh; A9 error/A11 warning | invalid→A9; cancelled→A7; confirm/shipping/done→A8; pending→A10; config error→A11 continue; shortage→A9; success→A12→A14→E+ | `Orders.jsx`, `OrderDetail.jsx`, order/consumption routes | Đã xác minh; no enforced transition sequence |
| UC15 | I; A1 open/tab → A2 products → A3 items → D1 stock → A4 payment/empty → A5 cash POST or A6 MoMo POST → D2 API validation → A7 pending order → A8 cash stock/ingredients or A12 poll/IPN → A13 done → A14 tab complete; A9/A10 errors | empty/invalid→A9; cash→A8→success/error A10; momo→A12[paid]→A13, [failed]→A9; API rejects→A9 | `Pos.jsx`, `PosLayout.jsx`, `orderRoute.js`, MoMo | Đã xác minh |
| UC16a | I; A1 GET POS orders → D1 → A2 search → A3 select → A4 detail → D2 print → A5 print or E+; A6 error | GET error→A6→E-; print branch returns detail; date/channel inputs not wired | `OrderSearch.jsx`, `orderRoute.js` | Partial controls; print works |
| UC16b | I; A1 GET POS orders → D1 → A2 filter → A3 totals → A4 voucher → A5 summary; A7 error | success→E~; error→A7→E-; create voucher/upload no handler | `Cashbook.jsx`, `orderRoute.js` | Partial; no ledger |
| UC17a | I/event; A1 GET stats → D1 → A2 render or A3 loading/error | success→E+; no data/failure→E~; event loops to A1 | `Dashboard.jsx`, `dashboardRoute.js` | Đã xác minh with caveat |
| UC17b | I; A1 GET orders → A2 period/group → A3 filter → A4 aggregate → D1 data → A5 render | success/empty data both may render; no API error recovery beyond logging; no payment filter | `Report.jsx`, order route | Đã xác minh with metric caveat |
| UC18 | I; A1 stats → D1 → A2 overview → D2 tab → A3 ingredients query→A4 list→D3 detail→A5 detail; or A7 history; A8 error | detail branch and history branch end display; failed fetch→A8 | Inventory tabs/routes | Đã xác minh |
| UC19 | I; A1 choose transaction → D1 role/type → A2/A3 data → A4 POST → D2 validations → D3 atomic stock → A5 transaction log → D4 → A6 result; A9 rollback/error | no role/invalid→A9; insufficient/concurrent→A9; log failure→rollback→A9; success→A6 | StockModal, inventory route, transaction model | Đã xác minh |
| UC20 | I; A1 list/detail → D1 action → A2 form → D2 validation → A3 draft → D3 confirm? → A4 confirm → D4 status → A5 stock+lines→A6 confirmed; A9 error/A10 draft | edit/cancel only eligible draft; duplicate request returns same; line updates idempotent | ReceiptsTab/Form/actions, receipt route/model | Đã xác minh |
| UC21a | I; A1 ingredients list → D1 read/create/edit/status → A2 validate → D2 → A3 persist/opening transaction → A4 refresh; A8 error | invalid/duplicate→A8; success→A4; no generic stock quantity edit/delete | Ingredient tabs/form, inventory route | Đã xác minh |
| UC21b | I; A1 supplier list → D1 action → A2 validate → D2 → A3 save/toggle → A4 refresh; A7 error | invalid/duplicate→A7; inactive cannot be selected in receipt | Supplier UI/route | Đã xác minh |
| UC21c | I; A1 select product → A2 GET recipe/ingredients → A3 edit rows → D1 save/delete/cancel → A4 validate → D2 → A5 PUT or A7 DELETE → A6 render; A8 errors | invalid size/ingredient/units/qty→A8; list-screen endpoint mismatch noted | RecipeEditor, RecipesTab, recipe route | UI partial/list bug |
| UC22 | I; A1 product list → A2 action → A3 product/promotion form+categories → A4 POST/PUT/delete → D1 auth/data → A5 save+catalog event → A6 refresh; A8 error | invalid→A8; promo value positive saves, blank/nonpositive clears; no category CRUD UI | Product/promotion screens/routes/model | Partial category UI |
| UC23 | I; A1 staff list → A2 create/edit/delete → A3/A5 fields/detail → D1 role/target/validation → A4 POST/A6 PUT/A7 DELETE → D2 → A8 refresh/A9 error | manager-created role forced staff; manager/admin target restrictions; reset password no UI | Staff pages, employee route | UI/API; reset UI missing |
| UC24 | I; A1 GET employees → A2 choose target/role → A3 PUT role → D1 validate target/role/admin → A4 save→A6 refresh or A5 error | target missing/admin/role invalid → A5; else success | `Permissions.jsx`, employee route | Đã xác minh |
| UC25 | I; A1 accounts list/detail → A2 action → A3 create/A5 update/A6 toggle/A7 reset → D1 validation/auth → A8 refresh/A9 error | duplicate/invalid role/password/self-disable→A9; otherwise persist | `Account.jsx`, account route/model | Đã xác minh |
| UC26 | I; A1 GET → D1 configured → A2/A3 form → A4 PUT → A5 validate → D2 → A6 Photon → D3 → A7 upsert → A9 success; A8 error | auth/coord/fee/geocode failure→A8; success→E+ | `DeliverySettings.jsx`, route/service/model | Đã xác minh |
| UC27a | I status update → A1 inspect → D1 cancel? → A2 revert or A3 recipe/aggregate → D2 missing recipe? → A4 warning or A5 deduct+tx→A8 save; A9 config/A10 shortage | invalid config may warning/continue by caller; insufficient no partial deduction; cancellation restores only deducted stock | consumption service, order route/models | Đã xác minh |
| UC27b | I; A1 list/summary → A2 select → A3 detail → A4 render → D1 retry? → A5 POST → D2 status → D3 already handled? → A6 recipe/stock → D4 sufficient? → A7 idempotent deduction → A8 refresh; A9 conflict | ineligible/already deducted/reverted/shortage/config error→A9 | Consumption UI/routes/service | Đã xác minh |
| UC28 | I; A1 customer rebuy → A2 iterate items → D1 product ref → A3 POST cart → A4 validate/add → D2 next item → A5 event/toast/navigate; A6 failure | missing product→skip; API success→loop; any failure→A6 (partial previous cart mutations remain) | `MyOrders.jsx`, `cartRoute.js` | Đã xác minh |
| UC29 | I; A1 select edit → A2 form → A3 input → A4 submit → A5 PATCH → D1 owner/pending → D2 address changed → A6 validate address/settings → A7 geocode/route → A8 recompute snapshot/fee/total → A9 save/emit → A10 refresh; A11 error | request/authorization failure→A11; no address change skips A6-A8; address/geocode/save failure→A11 | `MyOrders.jsx`, `orderRoute.js`, Photon/OSRM services | Đã xác minh |

## Kết luận kiểm tra

- Đủ **29/29 UC**, **35/35 diagram sheets đề xuất** (UC04 nằm trong diagram UC01/UC03 nên không tạo tờ riêng).
- Các Decision có guard yes/no hoặc các giá trị enum nêu rõ; không dùng include/extend. Không cần Fork/Join cho request tuần tự; các sự kiện realtime, callback IPN và polling được biểu diễn là trigger/loop riêng.
- Activity không có outgoing flow là end node hoặc bị ghi nhận là handler không triển khai; không đưa placeholder controls vào luồng thành công.
- Chưa xác minh: uptime/cấu hình môi trường thật của SMTP/Photon/OSRM/MoMo; CRUD category UI; profile update UI; dedicated staff password-reset UI; một số POS ledger controls; RecipesTab list endpoint đang sai.
- Không tạo file PlantUML Activity vì người dùng yêu cầu chuẩn bị dữ liệu để tự vẽ Visual Paradigm/PlantUML; đây là specification có thể chuyển trực tiếp thành swimlane/decision/control-flow.
