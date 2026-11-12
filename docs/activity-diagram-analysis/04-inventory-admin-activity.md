# UC18–UC27 — Kho và quản trị

## UC18 — Xem tồn kho và lịch sử giao dịch

**Swimlane:** Nhân viên/Quản lý/Admin | Inventory UI | Inventory API + Ingredient/Transaction DB  
**Đầu vào:** tìm kiếm/bộ lọc/phân trang; **đầu ra:** số liệu tổng quan, ingredient, giao dịch.

`● → mở /inventory → GET /inventory/stats → hiển thị tổng, giá trị theo category, cảnh báo low-stock, biến động 7 ngày và 6 giao dịch gần nhất`

- Tab nguyên liệu: filter category/active/stock/search/sort/page → `GET /inventory/ingredients` → `[lỗi]` hiển thị lỗi; `[OK]` render list.
- Chọn ingredient → `GET /inventory/ingredients/:id` → xem detail và 10 transaction gần nhất.
- Tab lịch sử → filter type/ingredient/date/search → `GET /inventory/transactions` → render history.
- Status được tính từ quantity/minStock; stock value = quantity × import price. Đây là hoạt động đọc dữ liệu, không đổi tồn.

**Source:** [Inventory.jsx](../../admin/src/pages/inventory/Inventory.jsx), [IngredientsTab.jsx](../../admin/src/pages/inventory/IngredientsTab.jsx), [IngredientDetailModal.jsx](../../admin/src/pages/inventory/IngredientDetailModal.jsx), [HistoryTab.jsx](../../admin/src/pages/inventory/HistoryTab.jsx), [inventoryRoute.js](../../server/src/routes/inventoryRoute.js), [ingredientModel.js](../../server/src/models/ingredientModel.js).

## UC19 — Ghi nhận giao dịch kho

**Swimlane:** Nhân viên/Quản lý/Admin | Ingredient Detail/StockModal UI | Inventory API + Ingredient/Transaction DB  
**Đầu vào:** type import/export/adjust, quantity hoặc target, price/supplier/reason; **đầu ra:** ingredient mới và transaction snapshot.

`● → mở chi tiết nguyên liệu → mở StockModal → chọn nhập/xuất; Admin/Manager còn có điều chỉnh → nhập dữ liệu → POST /inventory/ingredients/:id/transactions`

- API xác nhận token/role và ingredient tồn tại + active; nếu không → lỗi.
- Import/export: quantity phải dương; export không vượt tồn hiện tại. Import có thể cập nhật giá nhập gần nhất/nhà cung cấp.
- Adjustment chỉ admin/manager: target không âm, phải có reason và không bằng quantity hiện tại.
- `[invalid]` 400; `[ingredient không có hoặc inactive]` not-found/forbidden.
- `[valid]` cập nhật tồn bằng atomic conditional update để tránh âm/ghi đè concurrent change, tạo transaction (before/after, signed delta, value, reason, actor).
- `[transaction log lỗi]` rollback cập nhật tồn; `[concurrent update/insufficient]` conflict; `[thành công]` trả ingredient + transaction, UI refresh.

**Source:** [StockModal.jsx](../../admin/src/pages/inventory/StockModal.jsx), [inventoryRoute.js](../../server/src/routes/inventoryRoute.js), [stockTransactionModel.js](../../server/src/models/stockTransactionModel.js).

## UC20 — Quản lý phiếu nhập kho

**Swimlane:** Nhân viên/Quản lý/Admin | Receipts/ReceiptForm UI | Stock Receipt API + Supplier/Ingredient/Receipt/Transaction DB

1. `● → tab receipts → GET /stock-receipts → filter/list/detail`.
2. Tạo phiếu: chọn supplier/date/ingredient rows (quantity, price, expiry) → có thể lưu draft hoặc gửi yêu cầu confirm ngay.
3. API kiểm supplier active, ngày hợp lệ và không ở tương lai, 1..100 dòng active ingredient, quantity > 0, price ≥ 0, expiry hợp lệ và không trước ngày phiếu.
4. `[invalid]` trả lỗi; nếu request id lặp, trả receipt đã tạo thay vì duplicate.
5. `[hợp lệ]` tạo draft → UI có thể sửa draft hoặc confirm.
6. Confirm: `POST /stock-receipts/:id/confirm` → `[cancelled/already confirmed/processing active]` conflict; processing stale có thể retry.
7. `[hợp lệ]` trạng thái `draft → processing → confirmed`; mỗi line cộng tồn đúng một lần và ghi import transaction liên kết, có idempotency marker để recovery.
8. Nếu confirm ngay khi tạo thất bại, response có thể bao gồm saved draft; UI báo lỗi và giữ khả năng mở lại.
9. Hủy chỉ draft; staff chỉ sửa/hủy draft của chính họ; các status khác không sửa/hủy được.
10. Thành công → cập nhật list/detail; lỗi validation/concurrency → thông báo → `◎`.

**Source:** [ReceiptsTab.jsx](../../admin/src/pages/inventory/ReceiptsTab.jsx), [ReceiptForm.jsx](../../admin/src/pages/inventory/ReceiptForm.jsx), [receiptActions.js](../../admin/src/pages/inventory/receiptActions.js), [stockReceiptRoute.js](../../server/src/routes/stockReceiptRoute.js), [stockReceiptModel.js](../../server/src/models/stockReceiptModel.js).

## UC21 — Quản lý dữ liệu kho

**Swimlane:** Admin/Quản lý (quản lý dữ liệu) và Nhân viên (đọc) | Inventory UI | Inventory/Supplier/Recipe APIs + DB

### Nguyên liệu
`● → tab ingredients → thêm/sửa/đổi active → POST/PUT /inventory/ingredients hoặc PATCH /:id/status → API kiểm tên/unit/giá/số lượng trùng/hợp lệ → [lỗi] báo → [hợp lệ] lưu`.

Quantity không chỉnh qua edit ingredient. Tạo ingredient có positive opening stock thì tạo import transaction “opening stock”. Không xóa ingredient; deactivate.

### Nhà cung cấp
`tab suppliers → GET /suppliers → admin/manager thêm/sửa/status → API kiểm tên bắt buộc/duy nhất case-insensitive, phone/email → lưu`.

Danh sách tính thống kê từ receipts confirmed; supplier inactive không dùng cho phiếu mới. Nhân viên có quyền đọc theo route.

### Công thức (recipe)
Editor tải recipe sản phẩm/size qua `GET /recipes/product/:productId` cùng ingredients active; người dùng thêm/sửa/xóa hàng ingredient/quantity/unit → lưu `PUT /recipes/product/:productId` hoặc xóa `DELETE`.

API kiểm size đúng product; ingredient khác nhau và active; quantity dương; unit tương thích; giá trị không bị làm tròn về 0. Lỗi trả dòng invalid; thành công trả recipe/cost/stock/warnings.

**UI caveat đã xác minh:** `RecipesTab` list đang gọi `GET /stock-receipts`, không phải `/recipes/overview`; recipe editor có gọi đúng API recipe. Vì vậy không mô tả danh sách recipe như dữ liệu đúng; luồng biên tập recipe xác nhận riêng.

**Source:** [IngredientFormModal.jsx](../../admin/src/pages/inventory/IngredientFormModal.jsx), [IngredientsTab.jsx](../../admin/src/pages/inventory/IngredientsTab.jsx), [SupplierFormModal.jsx](../../admin/src/pages/inventory/SupplierFormModal.jsx), [RecipeEditorModal.jsx](../../admin/src/pages/inventory/RecipeEditorModal.jsx), [RecipesTab.jsx](../../admin/src/pages/inventory/RecipesTab.jsx), [inventoryRoute.js](../../server/src/routes/inventoryRoute.js), [supplierRoute.js](../../server/src/routes/supplierRoute.js), [recipeRoute.js](../../server/src/routes/recipeRoute.js).

## UC22 — Quản lý sản phẩm, danh mục và khuyến mãi

**Swimlane:** Admin/Quản lý | Product/Promotion UI | Product/Category API + DB | Client realtime

1. `● → mở sản phẩm → GET /products → list/search → chọn thêm/sửa/xóa`.
2. Add/edit form tải `GET /categories`, nhập thông tin product/image/size/price/stock/featured/promotion fields.
3. Gửi POST/PUT product → API yêu cầu admin/manager, kiểm dữ liệu và lưu.
4. Promotion nhập qua thuộc tính product: giá trị dương lưu type/value/date; giá trị rỗng/không dương khi cập nhật sẽ xóa promotion. Model hỗ trợ percent/fixed, khoảng hoạt động theo date; giá giảm không thấp hơn 0.
5. `[validation/auth lỗi]` API trả lỗi, form giữ lại; `[thành công]` lưu, phát catalog-change và UI refresh.
6. Delete product → API authorization/check → xóa hoặc lỗi; category được dùng trong form và có API CRUD backend nhưng không tìm thấy màn hình admin gọi create/update/delete category.

**Giới hạn:** Không có promotion API riêng; promotion là trường product. Category management UI chưa xác minh, chỉ xác nhận API và category fetch cho product form.

**Source:** [Products.jsx](../../admin/src/pages/products/Products.jsx), [AddProduct.jsx](../../admin/src/pages/products/AddProduct.jsx), [EditProduct.jsx](../../admin/src/pages/products/EditProduct.jsx), [Promotion.jsx](../../admin/src/pages/Promotion.jsx), [AddPromotion.jsx](../../admin/src/pages/AddPromotion.jsx), [EditPromotion.jsx](../../admin/src/pages/EditPromotion.jsx), [productRoute.js](../../server/src/routes/productRoute.js), [categoryRoute.js](../../server/src/routes/categoryRoute.js), [productModel.js](../../server/src/models/productModel.js).

## UC23 — Quản lý nhân viên

**Swimlane:** Admin/Quản lý | Staff UI | Employee API + User DB

`● → /staff → GET employees list → list excludes customer/admin → chọn thêm/xem/sửa/xóa`

- Tạo: form name/email/password/role → POST employee → admin có thể tạo staff/manager; manager tạo role bị ép về staff; email unique/required, password hash; user được tạo active/verified.
- Sửa: GET detail → form update tên/email/phone/active/password → PUT employee → kiểm quyền; password nếu gửi được hash.
- Xóa: DELETE employee → `[target là admin hoặc manager sửa/xóa manager khác / self-delete]` bị chặn; `[được phép]` hard delete.
- Lỗi validation/duplicate/not found/forbidden → UI thông báo; success → list refresh.

UI có CRUD staff, nhưng không thấy màn hình gọi API reset password riêng; không vẽ nhánh “quên/reset mật khẩu nhân viên” như thao tác giao diện đã xác nhận.

**Source:** [Staff.jsx](../../admin/src/pages/staff/Staff.jsx), [AddStaff.jsx](../../admin/src/pages/staff/AddStaff.jsx), [EditStaff.jsx](../../admin/src/pages/staff/EditStaff.jsx), [employeeRoute.js](../../server/src/routes/employeeRoute.js), [userModel.js](../../server/src/models/userModel.js).

## UC24 — Gán vai trò nhân viên

**Swimlane:** Admin | Permissions UI | Employee API + User DB

`● → mở /permissions (admin-only) → GET /employees → chọn staff → chọn role staff/manager → PUT /employees/:id/role → API kiểm role admin, target tồn tại/không phải admin, role thuộc staff|manager → [sai] 400/403/404 → [đúng] update User.role, trả user đã bỏ password → reload danh sách/hiển thị kết quả → ◎`.

Không suy ra chức năng gán `user` hoặc `admin` từ màn hình này. Backend account-update endpoint riêng chấp nhận tập role rộng hơn nhưng thuộc UC25.

**Source:** [Permissions.jsx](../../admin/src/pages/Permissions.jsx), [employeeRoute.js](../../server/src/routes/employeeRoute.js), [accountRoute.js](../../server/src/routes/accountRoute.js).

## UC25 — Quản lý tài khoản người dùng

**Swimlane:** Admin | Account UI | Account API + User DB

1. `● → mở /account → GET /accounts → list` hoặc chọn account → GET detail.
2. Admin tạo account → POST `/accounts` với name/email/password/role → API admin-only kiểm bắt buộc, role hỗ trợ, email duy nhất → `[lỗi]` thông báo; `[đúng]` hash password, tạo record.
3. Cập nhật → PUT `/accounts/:id` → kiểm role/email hợp lệ và không trùng → cập nhật/hash password nếu có.
4. Đổi active → PATCH `/accounts/:id/status`; endpoint toggle `isActive` (không nhận desired status). Admin hiện tại không được tự deactivate.
5. Reset password → PUT `/accounts/:id/password`; password phải tối thiểu 6 ký tự, hash và lưu.
6. API list/detail loại password và OTP khỏi response; UI reload/toast khi thành công.
7. Authentication/authorization fail, duplicate/invalid role, user missing hoặc self-deactivate → trả lỗi; không giả định thành công.

**Source:** [Account.jsx](../../admin/src/pages/Account.jsx), [accountRoute.js](../../server/src/routes/accountRoute.js), [userModel.js](../../server/src/models/userModel.js).

## UC26 — Cấu hình giao hàng cửa hàng

**Swimlane:** Admin | DeliverySettings UI | Delivery API + settings DB | Photon

`● → mở /delivery-settings (admin-only) → GET /delivery/settings → [chưa cấu hình] hiển thị trạng thái chưa cấu hình | [có cấu hình] hiển thị địa chỉ/fee`.

Lưu:
`Admin nhập/chọn địa chỉ + tọa độ + base fee + fee/km → PUT /delivery/settings → API kiểm token/admin → kiểm tọa độ hợp lệ, địa chỉ đã chọn, base fee integer >=0, fee/km integer >0 → Photon reverse geocode tọa độ`.

- `[validation/geocode lỗi]` trả lỗi, form hiện thông báo và giữ dữ liệu.
- `[hợp lệ]` upsert địa chỉ canonical, tọa độ, base fee, fee/km → UI nhận success và refresh.
- Public GET có thể trả `configured:false`; read attempt reverse geocoding và nếu location chưa verify thì báo unverified, không expose tọa độ.

Đây là cài đặt điểm xuất phát/đơn giá; khách hàng tính quote trong UC09.

**Source:** [DeliverySettings.jsx](../../admin/src/pages/DeliverySettings.jsx), [RestaurantLocationMap.jsx](../../admin/src/components/RestaurantLocationMap.jsx), [deliveryRoute.js](../../server/src/routes/deliveryRoute.js), [deliverySettingsModel.js](../../server/src/models/deliverySettingsModel.js), [geocodingService.js](../../server/src/services/geocodingService.js).

## UC27 — Theo dõi và xử lý tiêu thụ nguyên liệu theo đơn

**Swimlane:** Nhân viên/Quản lý/Admin | Inventory/Order UI | Consumption API + Order/Recipe/Ingredient/Transaction DB

### Tự động theo trạng thái đơn
Khi order chuyển confirmed/shipping/done, `consumeOrder` lấy recipe active theo product/size → quy đổi/aggregate lượng ingredient → `[không có recipe]` ghi warning, không chặn order → `[recipe/unit invalid]` lỗi cấu hình → `[thiếu nguyên liệu]` 409, không trừ một phần → `[đủ]` atomic decrement, ghi export transactions và order-consumption markers.

Order cancellation gọi `revertOrder`: chỉ hoàn quantities đã đánh dấu deducted → tăng lại tồn, ghi adjust transaction, chuyển consumption sang reverted.

### Tra cứu/thử lại thủ công
`● → inventory tab consumptions → GET /consumptions (list/summary) → chọn order → GET /consumptions/order/:orderId → hiển thị trạng thái/chi tiết → chọn retry → POST /consumptions/order/:orderId/retry`.

- Retry chỉ cho order confirmed/shipping/done; pending/cancelled trả lỗi.
- `[đã deducted]` hoặc `[đã reverted/không thể retry]` conflict; `[thiếu nguyên liệu]` conflict kèm shortage; `[recipe cấu hình lỗi]` trả lỗi cấu hình.
- `[có thể retry]` xử lý idempotent, không deduct trùng do unique order-consumption record/markers; thành công cập nhật trạng thái và ghi transaction.
- UI hiển thị kết quả/lỗi và có thể tải lại chi tiết.

**Giới hạn nghiệp vụ:** checkout precheck không reserve stock; missing recipe cho phép sale nhưng không deduct ingredient. Lỗi consumption trong MoMo IPN được log thay vì làm callback thanh toán thất bại. Consumption không phải Actor bên ngoài; nó là xử lý nội bộ.

**Source:** [ConsumptionsTab.jsx](../../admin/src/pages/inventory/ConsumptionsTab.jsx), [ConsumptionDetailModal.jsx](../../admin/src/pages/inventory/ConsumptionDetailModal.jsx), [OrderConsumptionPanel.jsx](../../admin/src/pages/inventory/OrderConsumptionPanel.jsx), [consumptionRoute.js](../../server/src/routes/consumptionRoute.js), [ingredientConsumptionService.js](../../server/src/services/ingredientConsumptionService.js), [orderConsumptionModel.js](../../server/src/models/orderConsumptionModel.js), [orderRoute.js](../../server/src/routes/orderRoute.js).
