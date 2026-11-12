# UC14–UC17 — Vận hành cửa hàng, POS và báo cáo

## UC14 — Xử lý đơn hàng cửa hàng

**Swimlane:** Nhân viên/Quản lý/Admin | Orders UI | Order API + Order/Stock/Consumption services | Socket.IO  
**Dữ liệu:** orderId, status; tùy hủy có reason (UI hiện gửi rỗng); kết quả là đơn đã đổi trạng thái hoặc lỗi.

1. `● → mở /orders → GET /orders/admin/all → API kiểm role (admin/manager/staff), populate customer/products, sort mới nhất → UI hiển thị danh sách`.
2. Người dùng lọc status hoặc tìm tên/điện thoại/orderId; chọn dòng → mở chi tiết.
3. `GET /orders/:id → [không tồn tại] 404 | [khách hàng không phải owner và không phải staff role] 403 | [được phép] trả chi tiết`.
4. Chọn status pending/confirmed/shipping/done/cancelled → UI gọi `PUT /orders/:id/status`.
5. API kiểm order tồn tại `[không] 404` và status hợp lệ `[không] 400`.
6. Trước khi lưu:
   - `[status = cancelled]` gọi hoàn tác tiêu thụ nguyên liệu.
   - `[status = confirmed | shipping | done]` thử tiêu thụ nguyên liệu.
   - `[status = pending]` bảo đảm tiêu thụ chưa bị hoàn tác.
7. `[lỗi cấu hình consumption]` thêm warning nhưng tiếp tục cập nhật status.
8. `[thiếu nguyên liệu/lỗi nghiệp vụ khác]` trả 409 kèm chi tiết thiếu; không cập nhật status; UI báo lỗi.
9. `[xử lý hợp lệ]` lưu status; nếu hủy: lưu reason mặc định `""` nếu UI không gửi, cancelledAt và khôi phục stock đã trừ.
10. Emit `order_status_updated` cho đơn không phải POS → reload qua `orders:changed` → toast thành công/warning → `◎`.

Backend không ép thứ tự chuyển trạng thái; không mô hình hóa một state machine chuyển status cố định. Lỗi fetch list bị log; lỗi tải detail được UI biểu diễn như không tìm thấy.

**Source:** [Orders.jsx](../../admin/src/pages/orders/Orders.jsx), [OrderDetail.jsx](../../admin/src/pages/orders/OrderDetail.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [authMiddleware.js](../../server/src/middlewares/authMiddleware.js), [ingredientConsumptionService.js](../../server/src/services/ingredientConsumptionService.js).

## UC15 — Tạo đơn bán tại POS

**Swimlane:** Nhân viên/Quản lý/Admin | POS UI/localStorage | Order API + DB/stock/consumption | MoMo  
**Đầu vào:** items (productId, quantity, size, price, name/image), tab/customer label, cash/MoMo; **đầu ra:** order/QR, payment/status.

1. `● → mở POS → chọn/tạo tab đơn`; tabs và draft items lưu browser localStorage.
2. UI tải product, refresh khi `catalog:changed`; nhân viên tìm/lọc, chọn product/size, tăng giảm số lượng hoặc xóa.
3. `[hết hàng theo stock hiển thị]` không cho thêm/tăng; `[tab đã hoàn tất]` không chỉnh sửa.
4. Chọn Thanh toán → `[đơn rỗng]` hiện lỗi; `[có dòng]` chọn Tiền mặt hoặc MoMo.
5. UI tạo customer name từ tên tab hoặc “Khách tại quầy”, note `Đơn POS: ...`; không thu phone/address.
6. **Nhánh tiền mặt:** xác nhận tiền mặt → gửi `POST /orders/pos`.
7. **Nhánh MoMo:** tạo QR/request → gửi `POST /orders/pos`.
8. API kiểm role admin/manager/staff, items không rỗng, phương thức, product tồn tại, size và tồn product.
9. `[validation fail]` 400/404; `[thiếu nguyên liệu]` 409; `[MoMo payment create lỗi]` 502 → UI báo lỗi, chưa đánh dấu hoàn tất.
10. `[hợp lệ]` tính tổng `price × quantity`; lưu order `pending`. Tiền mặt ban đầu `paymentStatus=paid`; MoMo ban đầu `pending`.
11. Nhánh tiền mặt: server trừ product stock và tiêu thụ nguyên liệu. `[thiếu nguyên liệu]` lưu order cancelled, ghi lý do, hoàn stock và trả 409. `[lỗi cấu hình recipe]` log/cảnh báo nhưng sale tiếp tục.
12. Nhánh MoMo: trả payment/QR URLs; UI poll `GET /orders/:id` mỗi 3 giây. IPN:
    - `[thành công và signature hợp lệ]` finalize stock, đặt paid/confirmed, thử consumption; lỗi consumption được log trong callback.
    - `[thất bại]` payment failed, order vẫn pending.
    - `[signature sai/order thiếu]` IPN error/not-found.
13. UI chỉ cho Hoàn tất khi quan sát payment paid → `PUT /orders/:id/status {status:"done"}` → `[lỗi]` toast; `[thành công]` đánh dấu tab complete → `◎`.

Tiền mặt thường có trạng thái ban đầu pending/paid, MoMo pending/pending; IPN thành công thành confirmed/paid, sau đó nhân viên có thể hoàn tất thành done/paid. POS completion không xóa item list trong tab localStorage.

**Source:** [PosLayout.jsx](../../admin/src/components/PosLayout.jsx), [Pos.jsx](../../admin/src/pages/pos/Pos.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js), [momoService.js](../../server/src/services/momoService.js).

## UC16 — Tra cứu đơn POS và xem tổng hợp sổ quỹ (một phần)

**Swimlane:** Nhân viên/Quản lý/Admin | OrderSearch/Cashbook UI | Order API  
**Dữ liệu:** order POS, chuỗi tìm kiếm, khoảng ngày; kết quả là danh sách/detail và tổng hợp client-side.

`● → chọn Tra cứu hoặc Sổ quỹ → GET /orders/pos-orders → API role-check, lọc note bắt đầu “Đơn POS:”, populate customer/items, sort mới nhất → UI hiển thị`

- Tra cứu: tìm ID/tên/điện thoại → chọn order → hiển thị items/tổng/phương thức/receipt; In hóa đơn gọi browser print.
- Bộ lọc ngày và kênh ở màn tra cứu không được nối vào lọc dữ liệu. Nút Hoàn trả không có handler.
- Sổ quỹ: tìm ID/tên/điện thoại, chọn khoảng ngày, chọn voucher để xem detail. Reload khi order-change/reconnect.
- UI tính doanh thu từ tổng giá trị các voucher đã tải; opening balance, thu khác, chi, hoàn tiền, nạp/rút đều hard-code 0; closing balance tính từ các con số đó.
- `Tạo phiếu` và chọn file không có handler; không có API/model sổ cái riêng trong luồng này.
- `[fetch lỗi]` Tra cứu và Sổ quỹ hiện lỗi trên giao diện; `[thành công]` hiển thị dữ liệu → `◎`.

**Cảnh báo diễn giải:** kết quả không loại đơn POS cancelled hoặc payment failed/unpaid khỏi tổng; không vẽ hoàn tiền hoặc lưu chứng từ thành công.

**Source:** [OrderSearch.jsx](../../admin/src/pages/pos/OrderSearch.jsx), [Cashbook.jsx](../../admin/src/pages/pos/Cashbook.jsx), [orderRoute.js](../../server/src/routes/orderRoute.js).

## UC17 — Xem dashboard và báo cáo bán hàng

**Swimlane:** Nhân viên/Quản lý/Admin | Dashboard/Report UI | Dashboard/Order API + DB  
**Đầu vào:** khoảng thời gian (today/7 days/30 days/this month), group day/week/month; **đầu ra:** KPI, chart, latest orders, top products.

### Dashboard
`● → mở dashboard → GET /dashboard/stats → server đếm product/user, lấy orders khác cancelled, tính order count/revenue, latest 5 orders và revenue buckets 7 ngày → trả stats → UI hiển thị KPI/chart/table`.

- `dashboard:changed` → refresh dashboard.
- `[fetch lỗi hoặc không có stats]` UI log lỗi và vẫn loading; không giả định có thông báo hoàn chỉnh.

### Report
`● → mở report → GET /orders/admin/all → [lỗi] log, sau loading UI tính từ data rỗng/đã có → [thành công] người dùng chọn kỳ/group`

- UI lọc theo calendar date cho today; 7/30 ngày dùng `diffDays <= 7/30` (không có kiểm tra lower bound); tháng so month/year.
- Tính count/revenue/customers/chart/top 5 products; bỏ cancelled khỏi revenue/count/customer/chart/top-product, nhưng cancelled vẫn thuộc mẫu số cancellation rate.
- `orders:changed` → refresh.
- KPI/chart hiển thị → `◎`.

Dashboard/reports không phải dataset báo cáo độc lập. Cả hai không loại payment pending/failed nếu order không cancelled.

**Source:** [Dashboard.jsx](../../admin/src/pages/Dashboard.jsx), [Report.jsx](../../admin/src/pages/Report.jsx), [dashboardRoute.js](../../server/src/routes/dashboardRoute.js), [orderRoute.js](../../server/src/routes/orderRoute.js).
