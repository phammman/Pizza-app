# 🔧 Hướng dẫn Test Promotion Database

## ✅ Các Thay Đổi Đã Sửa

### 1. **Backend - Sửa Database Schema**

- **File**: `server/src/models/productModel.js`
- **Thay đổi**:
  - Tách `promotion` thành schema riêng (promotionSchema)
  - Thêm `startDate` và `endDate` fields
  - Sử dụng `_id: false` để không tạo sub-document ID

### 2. **Frontend - Sửa Date Format**

- **File**: `admin/src/pages/AddPromotion.jsx`
- **Thay đổi**: Convert ngày từ input sang ISO format trước khi gửi

### 3. **Backend - Thêm Logging & Validation**

- **File**: `server/src/routes/productRoute.js`
- **Thay đổi**:
  - Thêm chi tiết logging để debug
  - Validation mức giảm phải > 0
  - Convert dates sang Date objects
  - Populate category khi return data

---

## 🚀 Cách Test

### **Bước 1: Restart Server**

```bash
cd server
npm start
```

Xem console log:

- ✅ Server running on port 5000
- ✅ MongoDB connected
- Sẽ có log chi tiết khi cập nhật promotion

### **Bước 2: Thêm Promotion Bằng Admin**

1. Mở **Admin Panel**: http://localhost:5173/addPromotion
2. Chọn **Loại Khuyến Mãi**:
   - Percent (%)
   - Giá cố định (đ)
3. Nhập **Mức giảm**: ví dụ 50 hoặc 50000
4. Chọn **Ngày hết hạn** (tùy chọn)
5. **Chọn sản phẩm** từ danh sách
6. Nhấn **Áp dụng Khuyến Mãi**

**Khi thành công:**

- Console server sẽ hiển thị:
  ```
  === UPDATE PRODUCT ===
  Product ID: 123...
  Promotion Data: {
    promotionType: "percent",
    promotionValue: 50,
    promotionStartDate: "2024-12-...",
    promotionEndDate: "2024-12-..."
  }
  Update data: { promotion: { type: "percent", value: 50, startDate: ..., endDate: ... } }
  Updated product: { name: "Pizza Pepperoni", promotion: { ... } }
  ```
- Toast notification: "✅ Áp dụng khuyến mãi thành công"

### **Bước 3: Kiểm Tra Database**

#### **Cách 1: Chạy Test Script**

```bash
cd server
node test-promotion.js
```

**Kết quả mong đợi:**

```
=== TESTING PROMOTION DATABASE ===

✅ Connected to MongoDB
✅ Found product with promotion:

Product Name: Pizza Pepperoni
Category: Pizza

Promotion Details:
  Type: percent
  Value: 50
  Start Date: 2024-12-20T...
  End Date: 2024-12-31T...

Price Calculation:
  Base Price: 150,000 đ
  Discount: 50
  Discounted Price: 75,000 đ

Pizza Sizes (with promotion):
  S: 100000 đ → 50000 đ
  M: 150000 đ → 75000 đ
  L: 200000 đ → 100000 đ

✅ Promotion is correctly stored in database!
```

#### **Cách 2: MongoDB Compass**

1. Kết nối đến: `mongodb://localhost:27017`
2. DB: `pizzaapp`
3. Collection: `products`
4. Tìm sản phẩm vừa cập nhật
5. Xem field `promotion`:

```json
{
  "type": "percent",
  "value": 50,
  "startDate": "2024-12-20T10:30:45.123Z",
  "endDate": "2024-12-31T23:59:59.000Z"
}
```

#### **Cách 3: MongoDB CLI**

```bash
# Kết nối
mongosh "mongodb://localhost:27017/pizzaapp"

# Kiểm tra promotion
db.products.find({ "promotion.value": { $gt: 0 } }).pretty()

# Xem chi tiết một sản phẩm
db.products.findOne({ _id: ObjectId("...") })
```

---

## ✅ Kiểm Tra End-to-End

### **1. Admin Thêm Promotion**

- [ ] Nhập mức giảm > 0
- [ ] Chọn ít nhất 1 sản phẩm
- [ ] Nhấn "Áp dụng"
- [ ] Thấy toast thành công

### **2. Database Lưu Promotion**

- [ ] Chạy test script → thấy promotion data
- [ ] MongoDB Compass → thấy promotion field
- [ ] Kiểm tra dates được lưu đúng

### **3. Frontend Hiển Thị Đúng**

#### **Admin - Promotion List**

1. Vào `/promotion`
2. Xem sản phẩm vừa thêm
3. Kiểm tra:
   - [ ] Giá gốc hiển thị
   - [ ] Giá giảm hiển thị
   - [ ] Mức giảm % hoặc đ hiển thị đúng
   - [ ] Status "Đang chạy" hoặc "Hết hạn"

#### **Customer - Product Detail**

1. Vào `/products` → chọn sản phẩm vừa thêm
2. Kiểm tra:
   - [ ] Giá gốc hiển thị strikethrough
   - [ ] Giá giảm hiển thị lớn hơn
   - [ ] Badge "🎉 Giảm 50%" hoặc tương tự
   - [ ] Các size (nếu pizza) hiển thị giá giảm

---

## 🔍 Troubleshooting

### **Problem: Promotion không lưu vào database**

**Check server logs:**

```
❌ ERROR UPDATE PRODUCT
message: ...
```

**Giải pháp:**

1. Kiểm tra MongoDB đang chạy: `mongosh` hoặc MongoDB Compass
2. Kiểm tra `.env` có `MONGODB_URL` đúng
3. Xem chi tiết error trong console server
4. Restart server: `npm start`

### **Problem: Promotion không hiển thị**

1. **Kiểm tra browser cache:**

   ```bash
   # Admin
   cd admin && npm run build

   # Client
   cd client && npm run build
   ```

2. **Restart server & browser:**
   - Ctrl+C server
   - Đóng browser tab
   - `npm start` & refresh browser

3. **Xóa localStorage:**
   ```javascript
   // Mở browser console (F12)
   localStorage.clear();
   // Reload page
   ```

### **Problem: Dates không lưu đúng**

**Check:**

1. Input type="date" trả về format `YYYY-MM-DD`
2. AddPromotion.jsx convert sang ISO: `new Date(expiry + "T23:59:59Z").toISOString()`
3. Backend lưu dưới dạng `new Date(promotionStartDate)`

**Debug:**

```bash
# Server console sẽ hiển thị:
Promotion Data: {
  promotionStartDate: "2024-12-20T...",
  promotionEndDate: "2024-12-31T..."
}
```

---

## 📝 Database Schema (Cấu Trúc Mới)

```javascript
promotion: {
  type: {
    type: String,
    enum: ["percent", "fixed"],
    default: null,
  },
  value: {
    type: Number,
    default: 0,
  },
  startDate: {
    type: Date,
    default: null,
  },
  endDate: {
    type: Date,
    default: null,
  }
}
```

---

## ✅ Success Criteria

Khi tất cả điều kiện dưới được đáp ứng, promotion system hoàn toàn thành công:

- [x] **Schema**: Promotion có đủ fields (type, value, startDate, endDate)
- [x] **API**: Route PUT lưu promotion vào database
- [x] **Frontend**: AddPromotion gửi đúng date format
- [x] **Database**: Promotion data được lưu với dates chính xác
- [ ] **Display**: Admin Promotion page hiển thị đúng discount
- [ ] **Customer**: Product Detail page hiển thị giá giảm
- [ ] **Expiry**: Promotion hết hạn được validate trên frontend

---

## 📞 Debug Command

Nếu cần kiểm tra nhanh:

```bash
# Terminal 1: Restart server
cd server && npm start

# Terminal 2: Monitor log
tail -f server.log  # (nếu có logging)

# Terminal 3: Test database
cd server && node test-promotion.js
```

**Chúc bạn test thành công! 🎉**
