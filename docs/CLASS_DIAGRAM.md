# Class Diagram va trich xuat mo hinh lop

## Pham vi va quy uoc

Tai lieu nay mo ta mo hinh du lieu backend dang co trong `server/src/models` va lop loi nghiep JavaScript duy nhat khai bao bang tu khoa `class`. Backend dung Mongoose/MongoDB; cac `User`, `Product`, `Order`... la model class do `mongoose.model()` tao ra tu schema, khong phai class JavaScript duoc viet bang `class`.

Frontend `admin` va `client` chu yeu khai bao React component bang function, khong khai bao class component trong cac route/page da kiem tra, nen khong dua component vao class diagram. Cac file route va service cung la module/function, khong duoc dien giai thanh class.

- `ObjectId` la `mongoose.Schema.Types.ObjectId`; MongoDB tu sinh `_id` cho document.
- `String`, `Number`, `Boolean`, `Date`, `Mixed`, mang va object la cac kieu khai bao trong schema. Kieu phan tu mang duoc ghi ro trong mo ta.
- `required: true` duoc ghi la bat buoc; field khong co `required` duoc ghi la khong bat buoc theo schema (khong dong nghia voi rang buoc NOT NULL cua relational DB).
- `default: null` la gia tri mac dinh null; field khong co default co the bi bo qua.
- Khong co tu khoa truy cap `public/private` cho schema path. Cac field duoi day la schema path; pham vi access code-level khong ap dung.
- Mongoose khong tao foreign key MongoDB. Cac `ref` la tham chieu Mongoose; cac ObjectId khong co `ref` chi la gia tri ID.
- `timestamps: true` them `createdAt` va `updatedAt` cho document/schema tuong ung.
- Phuong thuc Mongoose ke thua nhu `save()`, `findById()` khong liet ke vi khong duoc dinh nghia rieng trong source. Bang method chi liet ke ham/class method tu dinh nghia.
- Cac schema con duoc ghi theo ten bien schema chinh xac trong source; chung la embedded subdocument/value schema, khong phai class JS tu khai bao.

## Class Diagram

```mermaid
classDiagram
direction LR

class User {
  +ObjectId _id
  +String name
  +String email
  +String password
  +String role
  +String phone
  +savedAddressSchema[] addresses
  +Boolean isActive
  +Boolean isVerified
  +String otpCode
  +Date otpExpire
  +Date createdAt
  +Date updatedAt
}
class savedAddressSchema {
  +String label
  +String recipientName
  +String phone
  +String address
  +String details
  +Number latitude
  +Number longitude
  +Boolean isDefault
  +Date createdAt
  +Date updatedAt
}
class Category {
  +ObjectId _id
  +String name
  +String slug
  +Date createdAt
  +Date updatedAt
}
class Product {
  +ObjectId _id
  +String name
  +String description
  +String image
  +ObjectId category
  +sizeSchema[] sizes
  +Number price
  +Number stock
  +promotionSchema promotion
  +Boolean isFeatured
  +Date createdAt
  +Date updatedAt
  +getPriceInfo(size)
  +isPromotionActive(promotion, now)
  +applyPromotion(basePrice, promotion, now)
}
class sizeSchema {
  +String size
  +Number price
  +Number stock
}
class promotionSchema {
  +String type
  +Number value
  +Date startDate
  +Date endDate
}
class Cart {
  +ObjectId _id
  +ObjectId user
  +cartItemSchema[] items
  +Date createdAt
  +Date updatedAt
}
class cartItemSchema {
  +ObjectId _id
  +ObjectId product
  +Number quantity
  +String size
  +Number price
}
class Order {
  +ObjectId _id
  +ObjectId user
  +orderItemSchema[] items
  +Number totalPrice
  +Number itemSubtotal
  +Number deliveryFee
  +Number deliveryDistanceKm
  +ObjectId deliveryAddressId
  +Object deliveryAddressSnapshot
  +String customerName
  +String phone
  +String address
  +String note
  +String paymentMethod
  +String paymentStatus
  +Mixed paymentInfo
  +String momoOrderId
  +String momoRequestId
  +String momoTransId
  +Number momoResultCode
  +String momoMessage
  +Date momoPaidAt
  +String status
  +Boolean stockDeducted
  +String cancelReason
  +Date cancelledAt
  +Date createdAt
  +Date updatedAt
}
class orderItemSchema {
  +ObjectId _id
  +ObjectId product
  +Number quantity
  +String size
  +Number price
  +String name
  +String image
}
class Ingredient {
  +ObjectId _id
  +String code
  +String name
  +String category
  +String unit
  +Number quantity
  +Number minStock
  +Number importPrice
  +String supplier
  +String note
  +Boolean isActive
  +String[] appliedReceipts
  +String[] appliedOrders
  +Date createdAt
  +Date updatedAt
  +computeStatus(quantity, minStock)
  +round3(n)
}
class Recipe {
  +ObjectId _id
  +ObjectId product
  +String size
  +recipeItemSchema[] items
  +String note
  +Boolean isActive
  +String updatedByName
  +Date createdAt
  +Date updatedAt
}
class recipeItemSchema {
  +ObjectId ingredient
  +Number quantity
  +String unit
}
class Supplier {
  +ObjectId _id
  +String code
  +String name
  +String contactName
  +String phone
  +String email
  +String address
  +String taxCode
  +String note
  +Boolean isActive
  +Date createdAt
  +Date updatedAt
}
class StockReceipt {
  +ObjectId _id
  +String code
  +String clientRequestId
  +ObjectId supplier
  +String supplierName
  +String supplierPhone
  +Date receiptDate
  +String receivedBy
  +receiptItemSchema[] items
  +Number totalAmount
  +String note
  +String status
  +Date processingStartedAt
  +Date confirmedAt
  +ObjectId confirmedBy
  +String confirmedByName
  +Date cancelledAt
  +String cancelledByName
  +String cancelReason
  +ObjectId createdBy
  +String createdByName
  +Date createdAt
  +Date updatedAt
}
class receiptItemSchema {
  +ObjectId _id
  +ObjectId ingredient
  +String ingredientName
  +String ingredientCode
  +String unit
  +Number quantity
  +Number unitPrice
  +Number amount
  +String batchNumber
  +Date expiryDate
  +String note
}
class StockTransaction {
  +ObjectId _id
  +ObjectId ingredient
  +String ingredientName
  +String ingredientCode
  +String unit
  +String type
  +Number change
  +Number quantityBefore
  +Number quantityAfter
  +Number unitPrice
  +Number totalValue
  +String reason
  +String note
  +String supplier
  +ObjectId receipt
  +String receiptCode
  +ObjectId receiptItem
  +String batchNumber
  +Date expiryDate
  +ObjectId order
  +String orderCode
  +ObjectId createdBy
  +String createdByName
  +Date createdAt
  +Date updatedAt
}
class OrderConsumption {
  +ObjectId _id
  +ObjectId order
  +String orderCode
  +String orderType
  +String customerName
  +String status
  +Date processingStartedAt
  +lineSchema[] lines
  +missingRecipeSchema[] missingRecipes
  +shortageSchema[] shortages
  +Number totalValue
  +Date deductedAt
  +String deductedByName
  +Date revertedAt
  +String revertedByName
  +String revertReason
  +Date createdAt
  +Date updatedAt
}
class lineSchema {
  +ObjectId ingredient
  +String ingredientName
  +String ingredientCode
  +String unit
  +Number quantity
  +sourceSchema[] sources
  +Number quantityBefore
  +Number quantityAfter
  +Number unitPrice
  +Number value
}
class sourceSchema {
  +ObjectId product
  +String productName
  +String size
  +Number orderQuantity
  +Number perUnit
  +Number quantity
}
class missingRecipeSchema {
  +ObjectId product
  +String productName
  +String size
  +Number quantity
}
class shortageSchema {
  +ObjectId ingredient
  +String ingredientName
  +String unit
  +Number needed
  +Number available
  +String[] products
}
class DeliverySettings {
  +ObjectId _id
  +String restaurantAddress
  +Number latitude
  +Number longitude
  +Number baseFee
  +Number feePerKm
  +Date createdAt
  +Date updatedAt
}
class Staff {
  +ObjectId _id
  +String name
  +String email
}
class ConsumptionError {
  +Number status
  +String name
  +constructor(status, message, extra)
}

User "1" *-- "0..*" savedAddressSchema : embeds
Product "0..*" --> "0..1" Category : category ref
Product "1" *-- "0..*" sizeSchema : embeds sizes
Product "1" *-- "0..1" promotionSchema : embeds promotion
Cart "1" --> "1" User : unique user ref
Cart "1" *-- "0..*" cartItemSchema : embeds items
cartItemSchema "0..*" --> "1" Product : product ref
Order "0..*" --> "1" User : user ref
Order "1" *-- "0..*" orderItemSchema : embeds items
orderItemSchema "0..*" --> "1" Product : product ref
Recipe "0..*" --> "1" Product : product ref
Recipe "1" *-- "1..*" recipeItemSchema : embeds items
recipeItemSchema "0..*" --> "1" Ingredient : ingredient ref
StockReceipt "0..*" --> "1" Supplier : supplier ref
StockReceipt "1" *-- "1..*" receiptItemSchema : embeds items
receiptItemSchema "0..*" --> "1" Ingredient : ingredient ref
StockReceipt "0..*" --> "0..1" User : createdBy/confirmedBy
StockTransaction "0..*" --> "1" Ingredient : ingredient ref
StockTransaction "0..*" --> "0..1" StockReceipt : receipt ref
StockTransaction "0..*" --> "0..1" Order : order ref
StockTransaction "0..*" --> "0..1" User : createdBy ref
OrderConsumption "0..1" --> "1" Order : unique order ref
OrderConsumption "1" *-- "0..*" lineSchema : embeds lines
OrderConsumption "1" *-- "0..*" missingRecipeSchema : embeds missing recipes
OrderConsumption "1" *-- "0..*" shortageSchema : embeds shortages
lineSchema "0..*" *-- "0..*" sourceSchema : embeds sources
lineSchema "0..*" --> "1" Ingredient : ingredient ref
note for Staff "Standalone model; employeeRoute uses User instead"
```

## Danh muc lop va schema

### User

- **Vai tro/trach nhiem:** tai khoan dang nhap dung chung cho khach hang, staff, manager va admin; chua danh sach dia chi da luu.
- **Module:** tai khoan/xac thuc, nhan su, don hang, giao hang.
- **File:** [userModel.js](../server/src/models/userModel.js)
- **Thuoc tinh (schema path; access modifier khong ap dung):**

| Thuoc tinh               | Kieu                   | Mac dinh         | Rang buoc / tham chieu                   |
| ------------------------ | ---------------------- | ---------------- | ---------------------------------------- |
| `_id`                    | `ObjectId`             | MongoDB tu sinh  | khoa chinh document                      |
| `name`                   | `String`               | khong khai bao   | khong co `required`                      |
| `email`                  | `String`               | khong khai bao   | bat buoc, unique                         |
| `password`               | `String`               | khong khai bao   | bat buoc                                 |
| `role`                   | `String`               | `"user"`         | enum `user`, `staff`, `manager`, `admin` |
| `phone`                  | `String`               | `""`             | khong bat buoc                           |
| `addresses`              | `savedAddressSchema[]` | `[]`             | subdocument array                        |
| `isActive`               | `Boolean`              | `true`           | khong bat buoc                           |
| `isVerified`             | `Boolean`              | `false`          | khong bat buoc                           |
| `otpCode`                | `String`               | `null`           | khong bat buoc                           |
| `otpExpire`              | `Date`                 | `null`           | khong bat buoc                           |
| `createdAt`, `updatedAt` | `Date`                 | Mongoose quan ly | `timestamps: true`                       |

- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** `savedAddressSchema` embedded; duoc dung boi `authRoute`, `employeeRoute`, `accountRoute`, `addressRoute`, `dashboardRoute`, `deliveryRoute`, `orderRoute`, `inventoryRoute`, `stockReceiptRoute` va `ingredientConsumptionService`. Cac file nay la module tieu thu model, khong phai quan he schema.

### savedAddressSchema (embedded)

- **Vai tro:** dia chi giao hang luu trong `User.addresses`.
- **Module:** ho so/so dia chi.
- **File:** [userModel.js](../server/src/models/userModel.js)
- **Thuoc tinh:** `label: String = "Nhà riêng"`; `recipientName: String` bat buoc; `phone: String` bat buoc; `address: String` bat buoc; `details: String = ""`; `latitude: Number` bat buoc, min -90/max 90; `longitude: Number` bat buoc, min -180/max 180; `isDefault: Boolean = false`; schema bat `timestamps: true`. `_id` subdocument do Mongoose tu them.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** duoc chua boi `User`; API dia chi nam trong `addressRoute`; `Order.deliveryAddressId` giu ID dia chi duoc chon va `deliveryAddressSnapshot` luu ban chup thong tin dia chi.

### Category

- **Vai tro/trach nhiem:** danh muc san pham.
- **Module:** danh muc/catalog.
- **File:** [categoryModel.js](../server/src/models/categoryModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `name: String` (bat buoc); `slug: String` (unique, khong khai bao required/default); `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** `Product.category` tham chieu `Category`; duoc dung boi `categoryRoute` va `productRoute`.

### Product

- **Vai tro/trach nhiem:** san pham/menu, ton san pham, kich co va khuyen mai; cung cap tinh gia.
- **Module:** catalog, khuyen mai, gio hang, don hang.
- **File:** [productModel.js](../server/src/models/productModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `name: String` bat buoc, trim; `description: String = ""`, trim; `image: String = ""`; `category: ObjectId` ref `Category` (khong required); `sizes: sizeSchema[] = []`; `price: Number = 0`, min 0; `stock: Number = 0`, min 0; `promotion: promotionSchema | null = null`; `isFeatured: Boolean = false`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:**
  - `Product.getPriceInfo(size)` — instance method; tham so `size` khong khai bao kieu/required; tra object `{ originalPrice, finalPrice, hasPromotion, size, stock }`; lay gia theo size neu co va ap dung khuyen mai neu dang hieu luc.
  - `Product.isPromotionActive(promotion, now = new Date())` — static; tham so `promotion` va `now`; tra `Boolean`.
  - `Product.applyPromotion(basePrice, promotion, now = new Date())` — static; tham so `basePrice`, `promotion`, `now`; tra `Number` gia da giam, khong am, lam tron VND.
- **Behavior schema:** pre-save hook dua `price` va `stock` ve `0` neu `sizes` co phan tu.
- **Phu thuoc/quan he:** `Category`, embedded `sizeSchema`, `promotionSchema`; duoc dung boi `productRoute`, `dashboardRoute`, `cartRoute`, `orderRoute`, `recipeRoute`, `ingredientConsumptionService`.

### sizeSchema (embedded)

- **Vai tro:** gia va ton kho rieng tung size cua san pham.
- **Module:** catalog.
- **File:** [productModel.js](../server/src/models/productModel.js)
- **Thuoc tinh:** `size: String` bat buoc, enum `S/M/L`; `price: Number` bat buoc, default `0`; `stock: Number = 0`, min 0. `_id` bi tat (`_id: false`).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `Product.sizes`.

### promotionSchema (embedded)

- **Vai tro:** quy tac giam gia va khoang hieu luc tren san pham.
- **Module:** khuyen mai/catalog.
- **File:** [productModel.js](../server/src/models/productModel.js)
- **Thuoc tinh:** `type: String` enum `percent/fixed`, default `null`; `value: Number = 0`; `startDate: Date = null`; `endDate: Date = null`. `_id` bi tat (`_id: false`).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `Product.promotion`; cac static cua `Product` xu ly gia tri nay.

### Cart

- **Vai tro/trach nhiem:** gio hang cua mot tai khoan va cac dong mat hang.
- **Module:** gio hang/checkout.
- **File:** [cartModel.js](../server/src/models/cartModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `user: ObjectId` ref `User`, bat buoc va unique (mot gio hang/tai khoan); `items: cartItemSchema[] = []`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** embedded `cartItemSchema`; duoc dung boi `cartRoute` va `orderRoute`.

### cartItemSchema (embedded)

- **Vai tro:** mot dong san pham trong gio hang, giu gia tai luc them gio.
- **Module:** gio hang.
- **File:** [cartModel.js](../server/src/models/cartModel.js)
- **Thuoc tinh:** `_id: ObjectId` subdocument; `product: ObjectId` ref `Product`, bat buoc; `quantity: Number = 1`, min 1; `size: String = null`; `price: Number` bat buoc, default 0, min 0.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `Cart`, tham chieu `Product`.

### Order

- **Vai tro/trach nhiem:** don online/POS, snapshot gia va dia chi, trang thai don va thanh toan.
- **Module:** don hang, checkout/POS, thanh toan, giao hang.
- **File:** [orderModel.js](../server/src/models/orderModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `user: ObjectId` ref `User`, bat buoc; `items: orderItemSchema[] = []`; `totalPrice: Number` bat buoc, default 0; `itemSubtotal: Number = 0`; `deliveryFee: Number = 0`; `deliveryDistanceKm: Number = null`; `deliveryAddressId: ObjectId = null` (khong khai bao `ref`); `deliveryAddressSnapshot: Object` co cac thuoc tinh ben duoi; `customerName: String` bat buoc, trim; `phone: String = ""`, trim; `address: String` bat buoc, trim; `note: String = ""`, trim; `paymentMethod: String` enum `cod/momo`, default `cod`; `paymentStatus: String` enum `pending/paid/failed/refunded`, default `pending`; `paymentInfo: Mixed = {}`; `momoOrderId: String = null`, indexed; `momoRequestId: String = null`; `momoTransId: String = null`; `momoResultCode: Number = null`; `momoMessage: String = ""`; `momoPaidAt: Date = null`; `status: String` enum `pending/confirmed/shipping/done/cancelled`, default `pending`; `stockDeducted: Boolean = false`; `cancelReason: String = ""`; `cancelledAt: Date = null`; `createdAt`, `updatedAt: Date` (timestamps).
- **Cac truong `deliveryAddressSnapshot`:** `label: String = ""`, `recipientName: String = ""`, `phone: String = ""`, `address: String = ""`, `details: String = ""`, `latitude: Number = null`, `longitude: Number = null`. Day la object path khai bao truc tiep trong `orderSchema`, khong co `mongoose.Schema` rieng dat ten.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** `User`, `orderItemSchema`, va theo quy trinh duoc phoi hop boi `orderRoute` voi `Cart`, `Product`, `DeliverySettings`, `momoService`, `deliveryService`, `geocodingService`, `ingredientConsumptionService`; `OrderConsumption` va `StockTransaction` tham chieu don.

### orderItemSchema (embedded)

- **Vai tro:** snapshot mat hang, so luong, gia va thong tin hien thi tai thoi diem tao don.
- **Module:** don hang.
- **File:** [orderModel.js](../server/src/models/orderModel.js)
- **Thuoc tinh:** `_id: ObjectId` subdocument; `product: ObjectId` ref `Product`, bat buoc; `quantity: Number = 1`, min 1; `size: String = null`; `price: Number` bat buoc, default 0; `name: String = ""`; `image: String = ""`.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `Order`, tham chieu `Product`.

### Ingredient

- **Vai tro/trach nhiem:** danh muc nguyen lieu va so ton hien tai; cung cap ham tinh trang ton va lam tron.
- **Module:** kho, cong thuc, tieu hao.
- **File:** [ingredientModel.js](../server/src/models/ingredientModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `code: String` unique/indexed (khong required/default); `name: String` bat buoc, trim; `category: String` enum `dough/cheese/meat/vegetable/sauce/drink/packaging/other`, default `other`; `unit: String` enum don vi khai bao trong file, bat buoc; `quantity: Number = 0`, min 0; `minStock: Number = 0`, min 0; `importPrice: Number = 0`, min 0; `supplier: String = ""`, trim; `note: String = ""`, trim; `isActive: Boolean = true`; `appliedReceipts: String[] = []`, `select: false`; `appliedOrders: String[] = []`, `select: false`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:**
  - `Ingredient.computeStatus(quantity, minStock)` — static; tra `String` enum logic `out_of_stock`, `low_stock`, `in_stock`.
  - `Ingredient.round3(n)` — static; tra `Number` da lam tron 3 chu so thap phan.
- **Phu thuoc/quan he:** duoc tham chieu boi `Recipe`, `StockReceipt`, `StockTransaction`, `OrderConsumption`; duoc dung boi `inventoryRoute`, `recipeRoute`, `stockReceiptRoute`, `consumptionRoute`, `ingredientConsumptionService`.

### Recipe

- **Vai tro/trach nhiem:** dinh muc nguyen lieu theo san pham va size.
- **Module:** cong thuc/kho/tieu hao.
- **File:** [recipeModel.js](../server/src/models/recipeModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `product: ObjectId` ref `Product`, bat buoc, indexed; `size: String = null`; `items: recipeItemSchema[]`, phai co it nhat mot dong; `note: String = ""`, trim; `isActive: Boolean = true`; `updatedByName: String = ""`; `createdAt`, `updatedAt: Date` (timestamps). Unique index tren cap `(product, size)`.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** embedded `recipeItemSchema`; dung `Product` va `Ingredient`; duoc dung boi `recipeRoute` va `ingredientConsumptionService`.

### recipeItemSchema (embedded)

- **Vai tro:** luong mot loai nguyen lieu can cho mot san pham theo dinh muc.
- **Module:** cong thuc.
- **File:** [recipeModel.js](../server/src/models/recipeModel.js)
- **Thuoc tinh:** `ingredient: ObjectId` ref `Ingredient`, bat buoc; `quantity: Number` bat buoc, min 0.0001; `unit: String` bat buoc, enum theo `INGREDIENT_UNITS`. `_id` bi tat (`_id: false`).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `Recipe`, tham chieu `Ingredient`.

### Supplier

- **Vai tro/trach nhiem:** thong tin nha cung cap nguyen lieu.
- **Module:** kho/mua hang.
- **File:** [supplierModel.js](../server/src/models/supplierModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `code: String` unique/indexed (khong required/default); `name: String` bat buoc, trim; `contactName: String = ""`; `phone: String = ""`; `email: String = ""`, trim/lowercase; `address: String = ""`; `taxCode: String = ""`; `note: String = ""`; `isActive: Boolean = true`; cac chuoi co trim theo schema; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** `StockReceipt.supplier` ref den `Supplier`; duoc dung boi `supplierRoute` va `stockReceiptRoute`.

### StockReceipt

- **Vai tro/trach nhiem:** phieu nhap nguyen lieu, snapshot nha cung cap va cac dong nhap; ghi nhan nguoi tao/xac nhan.
- **Module:** kho/nhap hang.
- **File:** [stockReceiptModel.js](../server/src/models/stockReceiptModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `code: String` unique/indexed; `clientRequestId: String` unique/sparse; `supplier: ObjectId` ref `Supplier`, bat buoc/indexed; `supplierName: String` bat buoc; `supplierPhone: String = ""`; `receiptDate: Date` bat buoc/indexed; `receivedBy: String` bat buoc, trim; `items: receiptItemSchema[]`, it nhat mot dong; `totalAmount: Number = 0`, min 0; `note: String = ""`; `status: String` enum `draft/processing/confirmed/cancelled`, default `draft`, indexed; `processingStartedAt: Date = null`; `confirmedAt: Date = null`; `confirmedBy: ObjectId` ref `User`; `confirmedByName: String = ""`; `cancelledAt: Date = null`; `cancelledByName: String = ""`; `cancelReason: String = ""`; `createdBy: ObjectId` ref `User`; `createdByName: String = ""`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** embedded `receiptItemSchema`; tham chieu `Supplier` va `User`; sinh lien ket lich su voi `StockTransaction`; duoc dung boi `supplierRoute` va `stockReceiptRoute`.

### receiptItemSchema (embedded)

- **Vai tro:** dong nguyen lieu va snapshot thong tin tai thoi diem nhap kho.
- **Module:** kho/nhap hang.
- **File:** [stockReceiptModel.js](../server/src/models/stockReceiptModel.js)
- **Thuoc tinh:** `_id: ObjectId` (Mongoose tu them do schema khong tat `_id`); `ingredient: ObjectId` ref `Ingredient`, bat buoc; `ingredientName: String` bat buoc; `ingredientCode: String = ""`; `unit: String` bat buoc; `quantity: Number` bat buoc, min 0.001; `unitPrice: Number` bat buoc, min 0; `amount: Number` bat buoc, min 0; `batchNumber: String = ""`; `expiryDate: Date = null`; `note: String = ""`.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `StockReceipt`, tham chieu `Ingredient`; `StockTransaction.receiptItem` co the giu ID dong phieu.

### StockTransaction

- **Vai tro/trach nhiem:** lich su thay doi ton nguyen lieu, gom nhap/xuat/dieu chinh; luu snapshot truoc/sau va nguon phat sinh.
- **Module:** kho/lich su giao dich.
- **File:** [stockTransactionModel.js](../server/src/models/stockTransactionModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `ingredient: ObjectId` ref `Ingredient`, bat buoc/indexed; `ingredientName: String` bat buoc; `ingredientCode: String = ""`; `unit: String = ""`; `type: String` enum `import/export/adjust`, bat buoc/indexed; `change: Number` bat buoc; `quantityBefore: Number` bat buoc; `quantityAfter: Number` bat buoc; `unitPrice: Number = 0`, min 0; `totalValue: Number = 0`, min 0; `reason: String = ""`; `note: String = ""`; `supplier: String = ""` (khong phai ref); `receipt: ObjectId` ref `StockReceipt` (optional); `receiptCode: String = ""`; `receiptItem: ObjectId` (optional, khong ref); `batchNumber: String = ""`; `expiryDate: Date = null`; `order: ObjectId` ref `Order` (optional); `orderCode: String = ""`; `createdBy: ObjectId` ref `User` (optional); `createdByName: String = ""`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** tham chieu `Ingredient`, `StockReceipt`, `Order`, `User`; duoc dung boi `inventoryRoute`, `stockReceiptRoute`, `consumptionRoute`, `ingredientConsumptionService`. Schema dat unique partial indexes de tranh giao dich trung theo dong phieu va theo don/nguyen lieu/loai giao dich.

### OrderConsumption

- **Vai tro/trach nhiem:** ket qua va snapshot viec tru/hoan nguyen lieu cua mot don; ghi thieu cong thuc va tinh trang thieu nguyen lieu.
- **Module:** kho/tieu hao theo don.
- **File:** [orderConsumptionModel.js](../server/src/models/orderConsumptionModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `order: ObjectId` ref `Order`, bat buoc va unique; `orderCode: String = ""`, indexed; `orderType: String` enum `pos/online`, default `online`; `customerName: String = ""`; `status: String` enum `processing/deducted/insufficient/reverting/reverted`, default `processing`, indexed; `processingStartedAt: Date = null`; `lines: lineSchema[] = []`; `missingRecipes: missingRecipeSchema[] = []`; `shortages: shortageSchema[] = []`; `totalValue: Number = 0`; `deductedAt: Date = null`; `deductedByName: String = ""`; `revertedAt: Date = null`; `revertedByName: String = ""`; `revertReason: String = ""`; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co. Module export them hang so `CONSUMPTION_STATUSES` (khong phai method).
- **Phu thuoc/quan he:** `Order`, cac embedded schema ben duoi; su dung boi `consumptionRoute` va `ingredientConsumptionService`; index unique theo `order` ngan xu ly tru lap.

### lineSchema, sourceSchema, missingRecipeSchema, shortageSchema (embedded)

- **Vai tro:** cac cau truc snapshot con cua `OrderConsumption`.
- **Module:** kho/tieu hao.
- **File:** [orderConsumptionModel.js](../server/src/models/orderConsumptionModel.js)
- **Thuoc tinh:**
  - `lineSchema`: `ingredient: ObjectId` ref `Ingredient`, bat buoc; `ingredientName: String = ""`; `ingredientCode: String = ""`; `unit: String = ""`; `quantity: Number` bat buoc; `sources: sourceSchema[] = []`; `quantityBefore: Number = null`; `quantityAfter: Number = null`; `unitPrice: Number = 0`; `value: Number = 0`.
  - `sourceSchema`: `product: ObjectId`; `productName: String = ""`; `size: String = null`; `orderQuantity: Number = 0`; `perUnit: Number = 0`; `quantity: Number = 0`.
  - `missingRecipeSchema`: `product: ObjectId`; `productName: String = ""`; `size: String = null`; `quantity: Number = 0`.
  - `shortageSchema`: `ingredient: ObjectId`; `ingredientName: String = ""`; `unit: String = ""`; `needed: Number = 0`; `available: Number = 0`; `products: String[] = []`.
  - Ca bon schema deu tat `_id` bang `{ _id: false }`; cac ObjectId trong `sourceSchema`, `missingRecipeSchema`, `shortageSchema` khong khai bao `ref`.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc:** embedded trong `OrderConsumption`; cac dong tieu hao ket noi den `Ingredient` chi qua `lineSchema.ingredient`.

### DeliverySettings

- **Vai tro/trach nhiem:** cau hinh dia chi/toa do nha hang va cong thuc tinh phi giao hang.
- **Module:** cau hinh giao hang.
- **File:** [deliverySettingsModel.js](../server/src/models/deliverySettingsModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `restaurantAddress: String` bat buoc, trim; `latitude: Number` bat buoc, -90..90; `longitude: Number` bat buoc, -180..180; `baseFee: Number` bat buoc, min 0, default 0; `feePerKm: Number` bat buoc, min 1; `createdAt`, `updatedAt: Date` (timestamps).
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** duoc doc boi `deliveryRoute` va `orderRoute`, tinh phi qua `deliveryService`; khong co ref den entity khac trong schema.

### Staff

- **Vai tro/trach nhiem:** model `Staff` rieng voi hai truong ten/email.
- **Module:** nhan su (model rieng).
- **File:** [employeeModel.js](../server/src/models/employeeModel.js)
- **Thuoc tinh:** `_id: ObjectId` (tu sinh); `name: String` bat buoc, trim; `email: String` bat buoc, unique, trim. Schema khong bat `timestamps`.
- **Phuong thuc tu dinh nghia:** khong co.
- **Phu thuoc/quan he:** khong co ref. Trong ma route nhan vien hien tai, `employeeRoute` truy van model `User` va quan ly role `staff/manager`, khong import model `Staff`; vi vay `Staff` la model doc lap trong source, khong phai entity duoc route nhan vien hien tai su dung.

### ConsumptionError (class JavaScript)

- **Vai tro/trach nhiem:** loi nghiep vu co ma HTTP va thong tin bo sung cho quy trinh tieu hao nguyen lieu.
- **Module:** kho/tieu hao.
- **File:** [ingredientConsumptionService.js](../server/src/services/ingredientConsumptionService.js)
- **Thuoc tinh:** `status: Number` (gan tu tham so); `name: String` mac dinh tu `Error` va duoc dat `"ConsumptionError"`; cac key cua `extra: Object` duoc sao che truc tiep len instance bang `Object.assign` (khong co field `extra` rieng); `message: String` inherited tu `Error`.
- **Phuong thuc:**
  - `constructor(status, message, extra = {})` — nhan status HTTP, message va object tuy chon; goi `super(message)`, gan `name/status`, copy cac truong `extra`; khong co kieu tham so/return khai bao trong JS.
- **Pham vi access:** class duoc khai bao trong module, khong export rieng trong `module.exports`; module su dung local class de nhan biet loi.
- **Phu thuoc:** `Error` built-in; duoc tao va bat trong `ingredientConsumptionService`, duoc `consumptionRoute`, `orderRoute`/quy trinh dich vu su dung theo module.

## Quan he va rang buoc tham chieu dang chu y

- `Cart.user` la ref `User` va unique, gioi han mot document cart cho moi user.
- `Order.user` va cac `Order.items[].product` la ref. `Order.items[]` la snapshot dong don nhung van giu product ref.
- `Product.category`, `Recipe.product`, `Recipe.items[].ingredient`, `StockReceipt.supplier`, `StockReceipt.items[].ingredient`, `StockTransaction.ingredient/receipt/order/createdBy`, `OrderConsumption.order`, `OrderConsumption.lines[].ingredient` khai bao `ref` ro rang trong source.
- `Order.deliveryAddressId` khong khai bao `ref`; ID nay tro toi subdocument dia chi cua `User` theo logic route, con `deliveryAddressSnapshot` la ban chup ngay tren `Order`.
- `StockTransaction.receiptItem`, cac ID trong `sourceSchema`, `missingRecipeSchema`, `shortageSchema` khong khai bao `ref`; khong xem chung la foreign key co rang buoc.
- `Staff` khong phai bang nhan su ma cac route dang thao tac: route quan ly nhan vien su dung `User` voi `role`.
- Cac model co `timestamps: true` duoc Mongoose them `createdAt/updatedAt`; `Staff` khong bat timestamps.

## Dinh nghia han che va pham vi chinh xac

Kieu tham so va kieu tra ve khong duoc khai bao bang TypeScript/JSDoc trong phan model. Tai lieu chi dien giai kieu dua tren gia tri schema, code ham va return statement; voi method khong co khai bao kieu, ghi ro la kieu JS khong khai bao thay vi khang dinh mot signature static.
