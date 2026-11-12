# UC06–UC13 — Bán hàng trực tuyến

## UC06 — Quản lý địa chỉ giao hàng đã lưu

**Swimlane:** Khách hàng | Checkout/Address UI | Address API + User model | Photon | Browser Geolocation  
**Dữ liệu:** người nhận, điện thoại, nhãn, địa chỉ chi tiết, tọa độ, địa chỉ mặc định; đầu ra là danh sách địa chỉ đã chuẩn hóa/xác minh.

`● → mở checkout → GET /addresses + GET /delivery/settings → chọn địa chỉ đã chọn nếu còn hợp lệ, nếu không lấy địa chỉ mặc định, nếu không có thì địa chỉ verified đầu tiên → lưu selectedDeliveryAddressId cục bộ`.

Các hành động quản lý:

- `mở form thêm/sửa → nhập người nhận/điện thoại/nhãn/địa chỉ/tọa độ`
- Tìm địa chỉ: `[query < 3 ký tự]` chưa gọi tìm kiếm; `[>=3]` gọi Photon search; chọn gợi ý/đặt pin → Photon reverse geocode.
- Lấy vị trí thiết bị: Browser Geolocation → `[được phép và thành công]` cập nhật tọa độ/địa chỉ qua reverse geocode; `[bị từ chối/timeout/không hỗ trợ]` báo lỗi, người dùng nhập/chọn vị trí khác.
- Lưu: UI kiểm tra tọa độ trong phạm vi hợp lệ → `POST /addresses` (thêm) hoặc `PATCH /:addressId` (sửa) → API kiểm tra token, chuẩn hóa tọa độ/địa chỉ và reverse-geocode → `[không hợp lệ] 400/422, giữ form`; `[user/địa chỉ không tồn tại] 404`; `[hợp lệ] lưu; địa chỉ đầu tiên hoặc được chọn làm mặc định sẽ default → tải lại danh sách/toast thành công`.
- Đặt mặc định: `PATCH /:addressId/default → API bỏ default các địa chỉ khác → set selected item → reload`.
- Xóa: `DELETE /:addressId → API xóa; nếu xóa địa chỉ default thì đặt địa chỉ đầu tiên còn lại làm default → reload`; lỗi 404/500 thì thông báo.

**Source:** [Checkout.jsx](../../client/src/pages/Checkout.jsx), [DeliveryAddressForm.jsx](../../client/src/components/DeliveryAddressForm.jsx), [AddressLocationPicker.jsx](../../client/src/components/AddressLocationPicker.jsx), [addressRoute.js](../../server/src/routes/addressRoute.js), [userModel.js](../../server/src/models/userModel.js), [geocodingService.js](../../server/src/services/geocodingService.js).

## UC07 — Tra cứu thực đơn và khuyến mãi

**Swimlane:** Khách hàng | Catalog UI | Product API + Product/Category model | Socket.IO  
**Đầu vào:** category, search, trang, sort; **đầu ra:** list/detail sản phẩm, giá/khuyến mãi/tồn.

`● → mở danh mục → UI đặt search/sort/page → (search debounce 400ms; đổi filter thì page về 1) → GET /products?category&search&page&limit&sort → API tra cứu category slug, lọc tên không phân biệt hoa thường, áp sort và phân trang → trả sản phẩm + pagination`.

- `[danh sách có kết quả]` hiển thị card/giá/tồn/khuyến mãi → khách hàng chọn item → `GET /products/:id` → `[tìm thấy]` hiển thị chi tiết; `[không thấy]` 404.
- `[danh sách rỗng]` hiển thị trạng thái không có sản phẩm.
- `[hết hàng theo size]` sản phẩm đó vô hiệu hóa thao tác mua.
- Sự kiện `catalog:changed` → giao diện refresh danh mục.
- Lỗi list trả 500; UI kết thúc loading và log lỗi.

Giá khuyến mãi lấy từ product data; khuyến mãi chỉ hoạt động trong khoảng thời gian cấu hình. Không suy diễn thêm quy trình quản trị khuyến mãi trong UC khách hàng.

**Source:** [Pizza.jsx](../../client/src/pages/Pizza.jsx), [ProductCard.jsx](../../client/src/components/ProductCard.jsx), [ProductDetail.jsx](../../client/src/pages/ProductDetail.jsx), [productRoute.js](../../server/src/routes/productRoute.js), [productModel.js](../../server/src/models/productModel.js), [useRealtimeRefresh.js](../../client/src/hooks/useRealtimeRefresh.js).

## UC08 — Quản lý giỏ hàng

**Swimlane:** Khách hàng | Product/Cart UI | Cart API + Cart/Product model  
**Dữ liệu:** user, product, size, quantity, current price; đầu ra là giỏ cập nhật/tổng tiền.

1. `● → chọn sản phẩm/size/số lượng → [pizza chưa chọn size hoặc quantity vượt tồn hiển thị] báo lỗi UI → sửa lựa chọn`.
2. `[hợp lệ] POST /cart → API yêu cầu đăng nhập → kiểm tra product tồn tại/size/tồn kho → [thiếu product] 404; [size không hợp lệ/tồn không đủ] 400 → hiển thị lỗi`.
3. `[hợp lệ]` lấy giá khuyến mãi hiện tại → `[đã có dòng product+size]` tăng quantity và cập nhật giá | `[chưa có]` tạo dòng giỏ → thông báo thêm thành công.
4. `GET /cart → API trả dòng đã populate → UI hiển thị`.
5. Từ giỏ: chọn/bỏ chọn item hoặc tất cả (thay đổi cục bộ); tăng/giảm số lượng → API cập nhật giỏ và kiểm tồn → `[không đủ tồn]` báo số còn, giữ giỏ ở trạng thái API trả về; `[được]` reload/recalculate.
6. Xóa một dòng theo product+size hoặc xóa toàn bộ → API cập nhật → reload.
7. Xóa có thể dùng hoàn tác trong 7 giây; `[undo]` gọi lại thao tác thêm dòng/số lượng theo dữ liệu trước xóa.
8. Chỉ khi có item được chọn mới lưu `checkoutItems` và chuyển checkout; `[không có item chọn]` không tiếp tục.

**Source:** [ProductDetail.jsx](../../client/src/pages/ProductDetail.jsx), [ShoppingCart.jsx](../../client/src/pages/ShoppingCart.jsx), [ProductModal.jsx](../../client/src/components/ProductModal.jsx), [cartRoute.js](../../server/src/routes/cartRoute.js), [cartModel.js](../../server/src/models/cartModel.js).

## UC09 — Tính phí giao hàng

**Swimlane:** Khách hàng | Cart/Checkout UI | Delivery API/service | Photon | OSRM  
**Đầu vào:** addressId của địa chỉ đã lưu, delivery settings; **đầu ra:** khoảng cách, số km tính phí, deliveryFee.

`● → UI tải địa chỉ/settings → chọn verified address → POST /delivery/quote {addressId} (token) → API lấy địa chỉ user và settings`.

- `[không tìm thấy địa chỉ]` 404; `[thiếu settings]` 503; UI hiển thị lỗi và không cho checkout.
- `[tìm thấy]` xác minh địa chỉ nhà hàng và điểm đến bằng Photon reverse-geocode.
- `[tọa độ/địa chỉ không hợp lệ hoặc Photon lỗi]` trả lỗi, dừng tính phí.
- `[hợp lệ]` Delivery service gọi OSRM route theo đường bộ → `[không có tuyến]` 422; `[network/service lỗi]` 503.
- `[có tuyến]` chuyển mét sang km, làm tròn billable km lên, tính `round(baseFee + billableKm × feePerKm)` → trả `{distanceKm,billableKm,deliveryFee}` → UI hiển thị quote.
- Quote phải tồn tại để enable checkout; khi tạo đơn, server tính lại phí, không tin phí client gửi.

**Source:** [ShoppingCart.jsx](../../client/src/pages/ShoppingCart.jsx), [Checkout.jsx](../../client/src/pages/Checkout.jsx), [deliveryRoute.js](../../server/src/routes/deliveryRoute.js), [deliveryService.js](../../server/src/services/deliveryService.js), [geocodingService.js](../../server/src/services/geocodingService.js).

## UC10 — Đặt hàng trực tuyến

**Swimlane:** Khách hàng | Checkout UI | Order API + Cart/Product/Order DB | Delivery/Stock services  
**Đầu vào:** addressId, note, phương thức COD/MoMo, dòng product/size/quantity, idempotency key. **Trạng thái đầu:** order `pending`, payment `pending`.

1. `● → Checkout` kiểm tra địa chỉ được chọn, quote thành công, có ít nhất một item.
2. `[thiếu điều kiện]` giao diện chặn submit và báo người dùng.
3. `[đủ điều kiện]` submit `POST /orders/checkout` với idempotency key.
4. API xác thực token, payment method, key và danh sách item; kiểm địa chỉ/recipient/phone, giỏ, product/size.
5. Các nhánh từ bước kiểm tra: `[payment method/key/request không hợp lệ] 400`; `[idempotency key trùng payload khác hoặc checkout đang chạy/đã failed] 409`; `[địa chỉ không hợp lệ] 4xx`; `[product thiếu/size sai/tồn không đủ/nguyên liệu thiếu] 4xx/409` → UI hiển thị lỗi, không xóa giỏ chọn.
6. API lấy giá hiện tại (không tin giá client), tính quote giao hàng server-side, tạo snapshot đơn (items, subtotal, fee/distance, address, note, payment method).
7. `[COD]` `finalizeOrder` kiểm và trừ product stock → đánh dấu `stockDeducted`, xóa các dòng product+size đã đặt khỏi giỏ → đánh dấu checkout complete → trả thành công; đơn vẫn `pending`, payment `pending`.
8. `[MoMo]` chuyển sang khởi tạo thanh toán UC11; payment failure có thể để đơn ở trạng thái failed theo kết quả API; nhánh thành công xóa dòng giỏ đã đặt sau khi tạo thanh toán thành công.
9. Thành công → toast và chuyển `/my-orders`; lỗi không mong đợi → 500/thông báo API.

**Source:** [Checkout.jsx](../../client/src/pages/Checkout.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [orderModel.js](../../server/src/models/orderModel.js), [checkoutIdempotency.js](../../server/src/utils/checkoutIdempotency.js), [deliveryService.js](../../server/src/services/deliveryService.js).

## UC11 — Thanh toán qua MoMo

**Swimlane:** Khách hàng | Checkout/Result UI | Order API | MoMo Service/DB | MoMo  
**Đầu vào:** orderId/total/order info; **đầu ra:** QR/pay URL, payment status và transaction details.

1. `● → chọn MoMo và submit checkout → API gọi createPayment`.
2. Service ký HMAC yêu cầu `captureWallet`, gọi MoMo endpoint (mặc định test).
3. `[lỗi gọi, không rõ kết quả]` API trả 502 `PAYMENT_OUTCOME_UNKNOWN`; giao diện yêu cầu kiểm tra lịch sử đơn.
4. `[MoMo trả resultCode != 0]` lưu payment failure/hoàn tất xử lý checkout, trả 502 `PAYMENT_FAILED`.
5. `[tạo thành công]` lưu request/order ID, result/message, pay URL/QR/deeplink; đánh dấu checkout complete và xóa item tương ứng khỏi giỏ → trả URL.
6. UI hiển thị QR/deeplink/link thanh toán; “đã thanh toán” điều hướng về lịch sử. MoMo return route chỉ redirect kèm query; không xem query đó là xác nhận thanh toán.
7. MoMo gọi IPN → API kiểm chữ ký → `[signature sai]` trả lỗi IPN; `[không có order]` not-found; `[đã paid]` trả success idempotent.
8. `[IPN result thành công]` finalize stock, đặt `paymentStatus=paid`, `status=confirmed`, lưu transaction, thử tiêu thụ nguyên liệu, emit `order_status_updated`.
9. `[IPN thất bại]` đặt `paymentStatus=failed`, lưu transaction/message; không đổi order status.
10. Result page gọi API đọc order để hiển thị paymentStatus thực tế `[paid|failed|pending]` → `◎`.

**Source:** [Checkout.jsx](../../client/src/pages/Checkout.jsx), [OrderResult.jsx](../../client/src/pages/OrderResult.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [momoService.js](../../server/src/services/momoService.js).

## UC12 — Theo dõi đơn hàng của tôi

**Swimlane:** Khách hàng | MyOrders/OrderResult UI | Order API + Order DB | Socket.IO  
**Đầu vào:** token, filter tab hoặc orderId; **đầu ra:** danh sách/chi tiết đơn và trạng thái mới.

`● → mở lịch sử → GET /orders/my-orders → API chỉ query user hiện tại, populate item, sort mới nhất → [lỗi] log/hiển thị trang theo UI → [thành công] hiển thị id/ngày/items/tổng/payment/status → lọc tab cục bộ`.

Chi tiết: `GET /orders/:id → [không có] 404 | [không phải owner và không phải staff] 403 | [được phép] trả order → hiển thị`.

Realtime: Socket.IO nhận `order_status_updated` hoặc `order_info_updated` → thông báo → refresh đơn. Khi socket mất, tải API vẫn là luồng đọc dữ liệu.

**Source:** [MyOrders.jsx](../../client/src/pages/MyOrders.jsx), [OrderResult.jsx](../../client/src/pages/OrderResult.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [orderModel.js](../../server/src/models/orderModel.js), [socket.js](../../client/src/services/socket.js), [App.jsx](../../client/src/App.jsx).

## UC13 — Hủy đơn hàng của tôi

**Swimlane:** Khách hàng | MyOrders UI | Order API + Order/Stock/Consumption services | Socket.IO  
**Đầu vào:** orderId, reason; **đầu ra:** đơn cancelled hoặc lỗi.

1. `● → danh sách đơn → [status != pending]` không hiển thị thao tác hủy.
2. `[pending]` chọn lý do preset hoặc “Lý do khác”; trường hợp khác phải nhập nội dung → xác nhận.
3. UI gọi `PATCH /orders/:id/cancel {reason}`.
4. API kiểm theo thứ tự: `[order thiếu] 404`; `[không phải owner] 403`; `[status không pending] 400`; `[payment đã paid] 400`.
5. `[tất cả hợp lệ]` đặt status cancelled, lưu reason/time, revert ingredient consumption và restore stock nếu đã deduction; save order, emit `order_status_updated`.
6. `[thành công]` toast + reload danh sách → `◎`.
7. `[API/service error]` toast thất bại, giữ modal/đơn; không có nhánh hoàn tiền MoMo trong handler, đơn paid đã bị từ chối.

Server không bắt buộc reason. Hủy chỉ áp dụng order pending và chưa paid.

**Source:** [MyOrders.jsx](../../client/src/pages/MyOrders.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [orderModel.js](../../server/src/models/orderModel.js), [ingredientConsumptionService.js](../../server/src/services/ingredientConsumptionService.js).

## UC28 — Mua lại đơn hàng

**Mục tiêu:** chuyển các dòng sản phẩm còn tham chiếu product trong đơn cũ vào giỏ hiện tại; không tạo đơn hàng mới và không sao chép địa chỉ/thanh toán/ghi chú cũ.

**Actor/tiền điều kiện/kết quả:** Khách hàng đăng nhập, có order đã tải ở My Orders với status `done` hoặc `cancelled`; kết quả thành công thêm được một phần/toàn bộ item vào giỏ và điều hướng `/shoppingcart`. Màn hình chỉ hiện nút ở hai trạng thái này.

**Swimlane trái→phải:** Khách hàng | MyOrders UI | Cart API + Product/Cart DB.

### Activity registry

| ID | Activity / lane | Input → output | Tiếp theo / guard | Bằng chứng |
|---|---|---|---|---|
| A1 | Chọn “Mua lại” / Khách hàng | order đang xem | A2 | `MyOrders.jsx`, nút chỉ render với done/cancelled |
| A2 | Duyệt item của đơn / UI | order.items | A3 | `handleRebuy(order)` |
| A3 | Có product `_id`? / UI decision D1 | item.product?._id | Có → A4; Không → A6 | nhánh `if (!item.product?._id) continue` |
| A4 | Gửi add-to-cart / UI | productId, quantity, size | A5 | `POST /cart`, `handleRebuy` |
| A5 | Validate và cập nhật giỏ / API+DB | token, product/size/quantity | thành công → A6; API lỗi → A9 | `cartRoute.js` POST `/` |
| A6 | Còn item tiếp theo? / UI decision D2 | iterator | Có → A3; Hết → A7 | vòng `for...of` tuần tự |
| A7 | Phát `cart-changed` / UI | giỏ đã cập nhật | A8 | `handleRebuy` |
| A8 | Toast và chuyển giỏ / UI | — | Activity final | “Đã thêm lại vào giỏ hàng”; navigate |
| A9 | Hiện “Mua lại thất bại” / UI | error | Activity final | catch trong `handleRebuy` |

### Control flow — toàn bộ cạnh

- Initial → A1: bắt đầu từ thao tác của khách hàng trong lịch sử/chi tiết đơn.
- A1 → A2: thao tác được chọn.
- A2 → A3: bắt đầu item thứ nhất.
- A3 → A4 `[có product._id]`: gọi API thêm item.
- A3 → A6 `[không có product._id]`: bỏ qua item đã mất tham chiếu.
- A4 → A5: API nhận request có token.
- A5 → A6 `[2xx]`: tiếp tục vòng lặp.
- A5 → A9 `[request lỗi]`: thoát vòng lặp ngay; không rollback các item đã thêm trước đó.
- A6 → A3 `[còn item]`: xử lý item kế tiếp.
- A6 → A7 `[hết item]`: kết thúc vòng lặp bình thường.
- A7 → A8 → Activity final: thông báo thành công, điều hướng tới giỏ.
- A9 → Activity final: thông báo thất bại; không phát `cart-changed` và không điều hướng.

API từ chối nếu token thiếu/sai, product không còn, size không hợp lệ, hết hàng hoặc dữ liệu không hợp lệ; trường hợp request giữa vòng lặp lỗi thì các request trước vẫn đã ghi nhận. API lấy giá hiện hành/khuyến mãi tại lúc thêm; nếu item cùng product+size đã có trong cart thì cộng quantity, kiểm tra tồn.

**Luồng chính:** Initial → A1 → A2 → (A3→A4→A5→A6 lặp từng item) → A7 → A8 → final.  
**Luồng thay thế:** item product đã bị xóa: A3 → A6, bỏ qua; sau khi hết vòng vẫn thông báo thành công dù không item nào được thêm.  
**Luồng thất bại:** bất kỳ A5 nào lỗi → A9 → final; cart có thể ở trạng thái thêm một phần.

**Bố cục:** ba làn trái→phải như trên; initial và A1/A2 ở phía trên; A3/A6 đặt thành vòng lặp ở UI; A4/A5 ở lane API/DB; nhánh lỗi A5→A9 lệch phải/dưới; A8 và A9 có hai final node riêng hoặc merge rồi final (nên dùng hai final để giữ rõ kết quả).

| Node | Lane | Đi vào | Đi ra | Guard | Bằng chứng / xác minh |
|---|---|---|---|---|---|
| Initial | — | — | A1 | — | Đã xác minh: người dùng bấm nút |
| A1 | Khách hàng | Initial | A2 | order status done/cancelled | Đã xác minh: `MyOrders.jsx` |
| A2 | UI | A1 | A3 | — | Đã xác minh: `handleRebuy` |
| A3/D1 | UI | A2, A6 | A4 hoặc A6 | có/không product id | Đã xác minh |
| A4 | UI | A3 | A5 | — | Đã xác minh: `POST /cart` |
| A5 | API/DB | A4 | A6 hoặc A9 | được chấp nhận / lỗi | Đã xác minh: `cartRoute.js` |
| A6/D2 | UI | A3 hoặc A5 | A3 hoặc A7 | còn item / hết item | Đã xác minh: vòng `for...of` |
| A7 | UI | A6 | A8 | — | Đã xác minh |
| A8 | UI | A7 | Final | các request đều thành công | Đã xác minh |
| A9 | UI | A5 | Final | request lỗi | Đã xác minh |
| Final | — | A8 hoặc A9 | — | — | Đã xác minh |

## UC29 — Sửa thông tin đơn hàng của tôi

**Mục tiêu:** sửa người nhận, điện thoại, địa chỉ đã lưu và ghi chú của đơn `pending`; không sửa các mặt hàng hoặc phương thức thanh toán.

**Actor/tiền điều kiện/kết quả:** Khách hàng là chủ đơn, đơn còn pending. Thành công cập nhật thông tin order/snapshot/fee/total nếu đổi địa chỉ; lỗi thì giữ form và dữ liệu cũ.

**Swimlane trái→phải:** Khách hàng | MyOrders/EditOrder UI | Order API + DB | Photon/OSRM routing service.

### Activity registry

| ID | Activity / lane | Input → output | Tiếp theo / guard | Bằng chứng |
|---|---|---|---|---|
| A1 | Chọn “Sửa đơn” / Khách hàng | order | A2 | nút chỉ render nếu pending |
| A2 | Nạp form hiện tại / UI | recipient, phone, address, note, saved addresses | A3 | `OrderEditModal` |
| A3 | Nhập thông tin / UI | name, phone, note, optional saved address id | A4 | form fields |
| A4 | Lưu thay đổi / Khách hàng | form data | A5 | submit callback |
| A5 | Gửi PATCH order / UI | `/orders/:id`, fields | A6; request error → A15 | `handleUpdateOrder` |
| A6 | Tải order và kiểm quyền/trạng thái / API+DB | id, user id | D1 | `orderRoute.js` PATCH `/:id` |
| A7 | Báo lỗi quyền/trạng thái / UI | 404/403/400 | final | catch toast “Cập nhật thất bại” |
| A8 | Địa chỉ có đổi? / API decision D2 | deliveryAddressId/address | Có → A9; Không → A12 | route |
| A9 | Kiểm địa chỉ/settings / API+DB | saved address id | D3 | user.addresses + DeliverySettings |
| A10 | Reverse-geocode & tính quote / Photon+OSRM | lat/lon/settings | A11 | `reverseVietnameseAddress`, `calculateDeliveryQuote` |
| A11 | Cập nhật snapshot/fee/total / API | canonical address, recipient, phone, fee | A12 | route recomputes subtotal/total |
| A12 | Cập nhật các trường cho phép / API+DB | customerName, phone, address, note | A13; save error → A15 | `order.save()` |
| A13 | Emit order info event và trả success / API | order info | A14 | `order_info_updated` |
| A14 | Thông báo, đóng form, reload / UI | success response | final | `handleUpdateOrder` |
| A15 | Báo lỗi cập nhật địa chỉ / UI | API error | stay form/retry | catch toast |

### Control flow — toàn bộ cạnh

- Initial → A1 → A2 → A3 → A4 → A5 → A6: khách mở và gửi form.
- A6 → A7 `[không tồn tại / không phải owner / status != pending]` → final: 404/403/400; không sửa.
- A6 → A8 `[owner và pending]`: xét địa chỉ đổi.
- A8 → A9 `[deliveryAddressId được gửi]`; A8 → A12 `[không đổi địa chỉ]`.
- A9 → A15 `[địa chỉ không thuộc account]` hoặc `[settings chưa cấu hình]` → final giữ nguyên đơn.
- A9 → A10 `[địa chỉ hợp lệ/settings có]`.
- A10 → A15 `[geocode/route lỗi]`; A10 → A11 `[có quote hợp lệ]`.
- A11 → A12: thay snapshot, distance, deliveryFee, itemSubtotal và totalPrice.
- A12 → A13 → A14 → final: lưu thành công, emit `order_info_updated`, đóng form và fetch lại danh sách.
- A5 → A15 `[request thất bại]` và A12 → A15 `[lỗi save]`; UI catch hiện toast thất bại và không đóng form.
- A14 → A15 không xảy ra; request error giữ form mở.

Nếu `address` được gửi mà không có `deliveryAddressId`, API trả 400; UI gắn `deliveryAddressId` khi người dùng chọn địa chỉ mới. Recipient/phone rỗng trong payload địa chỉ mới lấy giá trị mặc định từ địa chỉ đã lưu.

**Luồng chính:** Initial → A1→A2→A3→A4→A5→A6→A8→A9→A10→A11→A12→A13→A14→final.  
**Luồng thay thế:** chỉ sửa tên/phone/note: A8→A12, không gọi Photon/OSRM.  
**Luồng thất bại:** A6/A9/A10 hoặc save lỗi → A7/A15, hiện lỗi và không đóng form.

**Bố cục:** ba làn chính Khách hàng/UI/API; Photon/OSRM là lane ngoài cùng phải chỉ dùng khi chọn địa chỉ khác. Đặt D1 sau A6; nhánh từ chối đi xuống final lỗi; D2 tách lane API thành “đổi/giữ địa chỉ”; A9 và A10 ở lane ngoài, đường lỗi đi xuống; A14 final ở cuối nhánh success.

| Node | Lane | Đi vào | Đi ra | Guard | Bằng chứng / xác minh |
|---|---|---|---|---|---|
| Initial | — | — | A1 | — | Đã xác minh |
| A1–A5 | Customer/UI | tuần tự | A6 | order pending trên UI | `MyOrders.jsx` |
| A6/D1 | API/DB | A5 | A7 hoặc A8 | exists+owner+pending | `orderRoute.js` PATCH |
| A7 | UI | A6 | Final | 404/403/400 | catch |
| A8/D2 | API | A6 | A9 hoặc A12 | đổi địa chỉ / giữ địa chỉ | route |
| A9 | API/DB | A8 | A10 hoặc A15 | saved address/settings tồn tại | route |
| A10 | Photon/OSRM | A9 | A11 hoặc A15 | geocode/quote thành công | services |
| A11–A13 | API/DB | A10 hoặc A8 | A12→A13→A14 | hợp lệ | route |
| A14 | UI | A13 | Final | save success | `handleUpdateOrder` |
| A15 | UI | A9/A10 | Final/form retry | API error | catch/validation |
| Final | — | A7/A14/A15 | — | — | Đã xác minh |
