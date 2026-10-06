# Cập nhật hệ thống Khuyến mãi - PizzaApp

## 📋 Tóm tắt thay đổi

Đã sửa lại toàn bộ hệ thống khuyến mãi để:

1. ✅ Khi thêm khuyến mãi cho sản phẩm nào thì sản phẩm đó được áp dụng ngay
2. ✅ Hiển thị giá gốc (gạch ngang) và giá sau khuyến mãi trong chi tiết sản phẩm
3. ✅ Hỗ trợ khuyến mãi theo từng size của pizza
4. ✅ Cải thiện UI/UX cho phần quản lý khuyến mãi

---

## 📁 Các file đã sửa

### 1. **Frontend Client - Chi tiết sản phẩm**

#### `client/src/pages/ProductDetail.jsx` - SỬA

- Thêm hàm `calculateDiscountedPrice()` để tính giá sau khuyến mãi
- Hỗ trợ 2 loại khuyến mãi:
  - **Phần trăm (%)**: Giảm X% từ giá gốc
  - **Cố định (đ)**: Giảm X đồng từ giá gốc
- Thêm các variable:
  - `originalPrice`: Giá gốc (không khuyến mãi)
  - `displayPrice`: Giá sau khuyến mãi
  - `hasPromotion`: Kiểm tra có khuyến mãi không
- Hiển thị:
  - Giá gốc bị gạch ngang bên trái
  - Giá khuyến mãi (màu đỏ, to hơn) bên phải
  - Badge "🎉 Giảm X% / Xđ" dưới giá
- Áp dụng cho pizza (từng size) và sản phẩm thường
- Cập nhật related products để cũng hiển thị khuyến mãi

#### `client/src/style/productDetail.css` - TẠO MỚI

- File CSS hoàn chỉnh cho ProductDetail.jsx
- Style cho:
  - Hiển thị giá (original + discount)
  - Breadcrumb, info, metadata
  - Size selection, quantity
  - Action buttons
  - Tabs, specs
  - Related products
  - Loading state
  - Responsive design

---

### 2. **Frontend Admin - Tạo/Quản lý khuyến mãi**

#### `admin/src/pages/AddPromotion.jsx` - SỬA

- **Xóa** field "Mã giảm giá" (không cần thiết, khuyến mãi áp dụng trực tiếp cho sản phẩm)
- **Giữ lại** các field:
  - Loại khuyến mãi (Phần trăm / Số tiền)
  - Mức giảm
  - Ngày hết hạn (tùy chọn)
- **Cải thiện UI**:
  - Hiển thị giá gốc → giá sau khuyến mãi khi chọn sản phẩm
  - Hiển thị loại sản phẩm (Pizza - S/M/L)
  - Preview giá real-time khi thay đổi mức giảm
  - Đếm số sản phẩm được chọn
  - Button xóa (×) nhanh trong danh sách chọn
  - Button lưu hiển thị số sản phẩm: "Áp dụng cho X sản phẩm"

#### `admin/src/pages/Promotion.jsx` - SỬA

- **Thêm cột mới**:
  - "Loại/Mức giảm": Hiển thị "Giảm X%" hoặc "Giảm Xđ"
  - "Giá gốc → Giá mới": So sánh giá trước/sau (gạch ngang + giá mới)
- **Cải thiện thông tin**:
  - Hiển thị tên sản phẩm + loại (Pizza - S/M/L)
  - Tính toán giá sau khuyến mãi
  - Status "Hoạt động" / "Hết hạn" với màu sắc
  - Xác nhận trước khi xóa
- **Table columns**: Sản phẩm | Loại/Mức | Giá | Hạn | Trạng thái | Hành động

#### `admin/src/style/promotion.css` - SỬA

- Thêm CSS cho các class mới:
  - `.product-info`: Flex container cho thông tin sản phẩm
  - `.product-size`: Style cho label kích thước (12px, màu xám)
  - `.product-prices`: Flex container cho hiển thị giá
  - `.original-price`: Gạch ngang, màu xám
  - `.discounted-price`: Màu đỏ, fontweight 600

---

## 🔧 Cách sử dụng

### Từ phía Admin:

1. **Tạo khuyến mãi mới**:
   - Vào `Quản lý khuyến mãi` → `+ Tạo khuyến mãi`
   - Chọn loại khuyến mãi (Phần trăm hoặc Số tiền)
   - Nhập mức giảm
   - Chọn ngày hết hạn (tùy chọn)
   - Chọn sản phẩm từ danh sách (xem preview giá mới)
   - Click "Áp dụng cho X sản phẩm"

2. **Xem danh sách khuyến mãi**:
   - Vào `Quản lý khuyến mãi`
   - Xem bảng với các thông tin:
     - Tên sản phẩm
     - Loại và mức giảm
     - Giá gốc → giá mới
     - Ngày hết hạn
     - Trạng thái (Hoạt động / Hết hạn)

3. **Xóa khuyến mãi**:
   - Click button "Xóa" ở hàng tương ứng
   - Xác nhận trong dialog

### Từ phía Khách hàng:

1. **Xem chi tiết sản phẩm được khuyến mãi**:
   - Giá gốc hiển thị bị gạch ngang
   - Giá khuyến mãi hiển thị to hơn, màu đỏ
   - Badge "🎉 Giảm X%" dưới giá
   - Với pizza: Khuyến mãi áp dụng cho từng size (giảm tương tự %)

2. **Ví dụ cụ thể**:
   - Pizza size S: Giá gốc 100,000đ → Giảm 50% → Giá mới: 50,000đ
   - Pizza size M: Giá gốc 150,000đ → Giảm 50% → Giá mới: 75,000đ
   - Burger: Giá gốc 80,000đ → Giảm 20,000đ → Giá mới: 60,000đ

---

## 🔑 Các chức năng chính

| Chức năng                | Chi tiết                                        |
| ------------------------ | ----------------------------------------------- |
| **Khuyến mãi theo size** | Pizza có thể khuyến mãi khác nhau cho từng size |
| **Loại khuyến mãi**      | Hỗ trợ % hoặc số tiền cố định                   |
| **Ngày hết hạn**         | Tùy chọn, có thể không giới hạn                 |
| **Hiển thị giá**         | Gốc (gạch ngang) + mới (đỏ, to)                 |
| **Status promotion**     | Tự động check hết hạn dựa trên endDate          |
| **Real-time preview**    | Admin xem preview giá khi tạo khuyến mãi        |

---

## 🛠️ Kỹ thuật

### Backend (Không thay đổi):

- Sử dụng fields trong Product model:
  - `promotion.type`: "percent" hoặc "fixed"
  - `promotion.value`: Mức giảm
  - `promotion.startDate`, `promotion.endDate`: Thời gian
- PUT `/products/:id` endpoint xử lý update promotion

### Frontend:

- React hooks: useState, useEffect
- API calls via axios
- Real-time calculation
- CSS styling cho UI

---

## 📝 Ghi chú

1. **Promotion áp dụng trực tiếp cho sản phẩm**: Không cần code khuyến mãi hay voucher
2. **Pizza support**: Khuyến mãi % được áp dụng cho TỪNG size riêng lẻ
3. **Validation**: Admin phải nhập mức giảm hợp lệ (> 0)
4. **Responsive**: Hiển thị đẹp trên desktop, tablet, mobile

---

## ✅ Test Checklist

- [ ] Admin tạo khuyến mãi phần trăm cho sản phẩm
- [ ] Admin tạo khuyến mãi số tiền cố định
- [ ] Khách hàng xem chi tiết sản phẩm được khuyến mãi → thấy giá mới
- [ ] Pizza: Mỗi size có giá khuyến mãi riêng
- [ ] Admin xem danh sách khuyến mãi → hiển thị giá gốc vs mới
- [ ] Admin xóa khuyến mãi → khuyến mãi biến mất
- [ ] Admin tạo khuyến mãi hết hạn → status hiển thị "Hết hạn"
- [ ] Build thành công (npm run build)
