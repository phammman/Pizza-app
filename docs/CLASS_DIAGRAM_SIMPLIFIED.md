# Biểu đồ lớp PizzaApp (bản tinh gọn)

Sơ đồ tập trung vào các model MongoDB đang tham gia vào luồng ứng dụng. Các kiểu `SavedAddress`, `ProductSize`, `Promotion`, `CartItem`, `OrderItem`, `DeliveryAddressSnapshot`, `RecipeItem`, `ReceiptItem` và `ConsumptionLine` là subdocument nhúng, không phải collection riêng.

```mermaid
classDiagram
    direction LR

    class User {
        <<collection>>
        +name: String
        +email: String
        +password: String
        +role: String
        +phone: String
        +addresses: SavedAddress[]
        +isActive: Boolean
        +isVerified: Boolean
    }

    class AuthSession {
        <<collection>>
        +user: ObjectId
        +jti: String
        +expiresAt: Date
        +revokedAt: Date
    }

    class Notification {
        <<collection>>
        +title: String
        +message: String
        +path: String
        +readBy: ObjectId[]
    }

    class Category {
        <<collection>>
        +name: String
        +slug: String
    }

    class Product {
        <<collection>>
        +name: String
        +description: String
        +image: String
        +category: ObjectId
        +sizes: ProductSize[]
        +price: Number
        +stock: Number
        +promotion: Promotion
        +isFeatured: Boolean
        +getPriceInfo(size: String): Object
        +isPromotionActive(promotion: Promotion, now: Date): Boolean$
        +applyPromotion(basePrice: Number, promotion: Promotion, now: Date): Number$
    }

    class Cart {
        <<collection>>
        +user: ObjectId
        +items: CartItem[]
    }

    class Order {
        <<collection>>
        +user: ObjectId
        +items: OrderItem[]
        +itemSubtotal: Number
        +deliveryFee: Number
        +deliveryDistanceKm: Number
        +deliveryAddressId: ObjectId
        +deliveryAddressSnapshot: DeliveryAddressSnapshot
        +totalPrice: Number
        +paymentMethod: String
        +paymentStatus: String
        +status: String
        +stockDeducted: Boolean
    }

    class DeliverySettings {
        <<collection>>
        +restaurantAddress: String
        +latitude: Number
        +longitude: Number
        +baseFee: Number
        +feePerKm: Number
    }

    class Ingredient {
        <<collection>>
        +code: String
        +name: String
        +category: String
        +unit: String
        +quantity: Number
        +minStock: Number
        +importPrice: Number
        +isActive: Boolean
        +computeStatus(quantity: Number, minStock: Number): String$
        +round3(n: Number): Number$
    }

    class Supplier {
        <<collection>>
        +code: String
        +name: String
        +contactName: String
        +phone: String
        +email: String
        +isActive: Boolean
    }

    class Recipe {
        <<collection>>
        +product: ObjectId
        +size: String
        +items: RecipeItem[]
        +isActive: Boolean
    }

    class StockReceipt {
        <<collection>>
        +code: String
        +supplier: ObjectId
        +items: ReceiptItem[]
        +totalAmount: Number
        +status: String
        +createdBy: ObjectId
        +confirmedBy: ObjectId
    }

    class StockTransaction {
        <<collection>>
        +ingredient: ObjectId
        +type: String
        +change: Number
        +quantityBefore: Number
        +quantityAfter: Number
        +receipt: ObjectId
        +order: ObjectId
        +createdBy: ObjectId
    }

    class OrderConsumption {
        <<collection>>
        +order: ObjectId
        +lines: ConsumptionLine[]
        +status: String
        +totalValue: Number
    }

    User "1" <-- "0..*" AuthSession : user ref
    User "1" <-- "0..1" Cart : unique user ref
    User "1" <-- "0..*" Order : user ref
    User "0..*" <-- "0..*" Notification : readBy refs

    Category "0..1" <-- "0..*" Product : category ref
    Product "0..*" <-- "0..*" Cart : items[].product ref
    Product "0..*" <-- "0..*" Order : items[].product ref
    Product "1" <-- "0..*" Recipe : product ref

    Ingredient "0..*" <-- "0..*" Recipe : items[].ingredient ref
    Supplier "1" <-- "0..*" StockReceipt : supplier ref
    Ingredient "0..*" <-- "0..*" StockReceipt : items[].ingredient ref
    Ingredient "1" <-- "0..*" StockTransaction : ingredient ref
    StockReceipt "0..1" <-- "0..*" StockTransaction : receipt ref optional
    Order "0..1" <-- "0..*" StockTransaction : order ref optional
    User "0..2" <-- "0..*" StockReceipt : createdBy / confirmedBy
    User "0..1" <-- "0..*" StockTransaction : createdBy
    Order "1" <-- "0..1" OrderConsumption : unique order ref
    Ingredient "0..*" <-- "0..*" OrderConsumption : lines[].ingredient ref
```

## Quy ước

- Mỗi thuộc tính và phương thức có phạm vi truy cập UML. `+` biểu thị thành viên công khai. Mã JavaScript/Mongoose không khai báo mức truy cập `+`, `-`, `#` hoặc `~`; ký hiệu trong sơ đồ là quy ước UML, không phải cơ chế bảo mật của ứng dụng.
- Trong Mermaid, hậu tố `$` đánh dấu phương thức tĩnh. `getPriceInfo` là phương thức instance; các phương thức còn lại trong `Product` và `Ingredient` là static.
- `<<collection>>` là model được lưu thành collection MongoDB. Các thuộc tính mảng/đối tượng mang kiểu subdocument ở phần đầu tài liệu được nhúng vào lớp cha.
- Các liên kết `ref` là quan hệ tham chiếu ObjectId. `Product.category` và `Order.deliveryAddressId` có thể không có; `deliveryDistanceKm`, `receipt`, `order`, `createdBy` và `confirmedBy` có thể không có theo schema. `deliveryAddressId` trỏ đến địa chỉ nhúng trong `User.addresses`.
- `DeliverySettings` được dùng để tính phí giao hàng nhưng không có khóa ngoại tới `Order`. Nhân viên, quản lý và quản trị viên là các bản ghi `User` với `role` tương ứng; model `Staff` riêng chưa được route nhân viên sử dụng.
- `User.password` lưu mật khẩu đã băm. Tham số `size` của `getPriceInfo` là tùy chọn; `now` trong hai phương thức tĩnh của `Product` mặc định là thời điểm hiện tại.
- Chỉ thể hiện các phương thức được khai báo trực tiếp trong schema model. Các thao tác CRUD và nghiệp vụ ở route/service không phải phương thức của các model này nên không được tự thêm vào sơ đồ.
