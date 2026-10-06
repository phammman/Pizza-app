# 🧪 Hướng dẫn Test Hệ thống Khuyến mãi

## ✅ Test Cases

### 1. **Admin - Tạo khuyến mãi phần trăm**

**Bước:**

1. Đăng nhập vào admin panel
2. Vào menu **"Quản lý khuyến mãi"** → **"+ Tạo khuyến mãi"**
3. Chọn **"Loại khuyến mãi"** = `Phần trăm (%)`
4. Nhập **"Phần trăm giảm"** = `20` (20%)
5. Để trống **"Ngày hết hạn"** (hoặc chọn một ngày)
6. Chọn 2-3 sản phẩm (ví dụ: Pizza, Burger, Mỳ Ý)
7. Xem preview giá:
   - **Pizza S (100k)** → Hiện "80k"
   - **Burger (80k)** → Hiện "64k"
8. Click **"Áp dụng cho 3 sản phẩm"**

**Kỳ vọng:**

- ✅ Toast: "Áp dụng khuyến mãi thành công"
- ✅ Chuyển về trang danh sách khuyến mãi
- ✅ 3 sản phẩm vừa chọn xuất hiện trong bảng

---

### 2. **Admin - Tạo khuyến mãi số tiền cố định**

**Bước:**

1. Vào **"Quản lý khuyến mãi"** → **"+ Tạo khuyến mãi"**
2. Chọn **"Loại khuyến mãi"** = `Số tiền cố định (đ)`
3. Nhập **"Số tiền giảm"** = `50000` (giảm 50 nghìn)
4. Chọn ngày hết hạn: chọn ngày mai
5. Chọn 1 sản phẩm (ví dụ: Combo)
6. Xem preview:
   - Giá gốc → Giá mới (giảm 50k)
7. Click **"Áp dụng cho 1 sản phẩm"**

**Kỳ vọng:**

- ✅ Khuyến mãi được tạo
- ✅ Ngày hết hạn hiển thị đúng trong bảng
- ✅ Status = "Hoạt động" (vì chưa quá hạn)

---

### 3. **Admin - Xem danh sách khuyến mãi**

**Bước:**

1. Vào **"Quản lý khuyến mãi"**
2. Xem bảng khuyến mãi

**Kỳ vọng:**

- ✅ **Cột "Sản phẩm"**: Hiển thị tên sản phẩm + loại (Pizza - S/M/L)
- ✅ **Cột "Loại/Mức giảm"**:
  - Nếu % → "Giảm 20%"
  - Nếu cố định → "Giảm 50000đ"
- ✅ **Cột "Giá gốc → Giá mới"**:
  - Giá gốc bị gạch ngang, màu xám
  - Giá mới màu đỏ, fontweight đậm
  - Ví dụ: `~~100000đ~~ **80000đ**`
- ✅ **Cột "Hạn"**: Hiển thị ngày hết hạn hoặc "Không giới hạn"
- ✅ **Cột "Trạng thái"**:
  - "Hoạt động" (xanh) nếu chưa hết hạn
  - "Hết hạn" (vàng) nếu đã quá ngày hết hạn

---

### 4. **Admin - Xóa khuyến mãi**

**Bước:**

1. Vào **"Quản lý khuyến mãi"**
2. Click button **"Xóa"** của một sản phẩm
3. Xác nhận trong dialog

**Kỳ vọng:**

- ✅ Dialog hiện lên: "Bạn chắc chắn muốn xóa khuyến mãi này?"
- ✅ Click OK → Toast: "Đã xóa khuyến mãi"
- ✅ Sản phẩm biến mất khỏi bảng

---

### 5. **Khách - Xem chi tiết sản phẩm có khuyến mãi**

**Bước:**

1. Đăng nhập hoặc tạo tài khoản
2. Vào trang chủ **"Khám phá menu"**
3. Click vào sản phẩm **Pizza** được khuyến mãi (ví dụ: Pizza Hạnh Phúc)

**Kỳ vọng:**

- ✅ **Phần giá**:
  - Giá gốc hiển thị bị gạch ngang bên trái: `~~100000đ~~`
  - Giá khuyến mãi hiển thị bên phải, màu đỏ, to hơn: `**80000đ**`
  - Badge dưới: `🎉 Giảm 20%`
- ✅ **Phần kích thước** (nếu là pizza):
  - Size S: Giá gốc 100k → Hiện 80k (giảm 20%)
  - Size M: Giá gốc 150k → Hiện 120k (giảm 20%)
  - Size L: Giá gốc 200k → Hiện 160k (giảm 20%)
  - **Quan trọng**: % giảm đều nhau, nhưng số tiền giảm khác nhau!

---

### 6. **Khách - Xem sản phẩm không có khuyến mãi**

**Bước:**

1. Click vào sản phẩm **không** được khuyến mãi

**Kỳ vọng:**

- ✅ Chỉ hiển thị 1 giá (không gạch ngang)
- ✅ Không có badge khuyến mãi
- ✅ Layout bình thường

---

### 7. **Khách - Xem sản phẩm liên quan (Related)**

**Bước:**

1. Vào chi tiết sản phẩm
2. Scroll xuống cuối → phần **"Sản phẩm cùng loại"**

**Kỳ vọng:**

- ✅ Sản phẩm có khuyến mãi:
  - Hiển thị giá gốc gạch ngang + giá mới (đỏ)
  - Ví dụ: `~~100000đ~~ 80000đ`
- ✅ Sản phẩm không khuyến mãi:
  - Hiển thị 1 giá bình thường
  - Ví dụ: `50000đ`

---

### 8. **Pizza - Khuyến mãi theo từng size**

**Setup:**

1. Admin tạo 2 khuyến mãi:
   - **Pizza Hạnh Phúc**: Giảm 20%
   - **Pizza Yêu Thương**: Giảm 10000đ cố định

**Test Pizza 20%:**

1. Xem chi tiết Pizza Hạnh Phúc
2. Chọn Size S → Giá gốc 100k → Hiện 80k (100k - 20%)
3. Chọn Size M → Giá gốc 150k → Hiện 120k (150k - 20%)
4. Chọn Size L → Giá gốc 200k → Hiện 160k (200k - 20%)

**Kỳ vọng:**

- ✅ Chuyển size → Giá cập nhật theo size mới
- ✅ % giảm nhất quán, số tiền giảm khác nhau

**Test Pizza 10000đ cố định:**

1. Xem chi tiết Pizza Yêu Thương
2. Chọn Size S → Giá gốc 100k → Hiện 90k (100k - 10k)
3. Chọn Size M → Giá gốc 150k → Hiện 140k (150k - 10k)
4. Chọn Size L → Giá gốc 200k → Hiện 190k (200k - 10k)

**Kỳ vọng:**

- ✅ Số tiền giảm nhất quán, giá mới khác nhau

---

## 🐛 Edge Cases

### Trường hợp 1: Khuyến mãi quá lớn

- Sản phẩm giá 50k, khuyến mãi giảm 60k cố định
- **Kỳ vọng**: Giá mới = 0đ (không âm)

### Trường hợp 2: Khuyến mãi hết hạn

- Tạo khuyến mãi với ngày hết hạn = hôm qua
- **Kỳ vọng**: Status = "Hết hạn" (màu vàng)

### Trường hợp 3: Không chọn sản phẩm

- Bấm "Tạo khuyến mãi" nhưng không chọn sản phẩm nào
- **Kỳ vọng**: Toast error "Vui lòng chọn ít nhất một sản phẩm"

### Trường hợp 4: Mức giảm = 0

- Nhập mức giảm = 0
- **Kỳ vọng**: Toast error "Vui lòng nhập mức giảm hợp lệ"

---

## 📊 Dữ liệu Test

### Sample Promotion 1 - Phần trăm

```
Loại: Phần trăm
Mức: 20%
Ngày hết: Không giới hạn
Sản phẩm:
  - Pizza Hạnh Phúc (100k/150k/200k S/M/L)
  - Burger Ngon (80k)
```

**Kết quả kỳ vọng:**

- Pizza S: 100k → 80k
- Pizza M: 150k → 120k
- Burger: 80k → 64k

### Sample Promotion 2 - Cố định

```
Loại: Số tiền cố định
Mức: 30000đ
Ngày hết: 2025-12-31
Sản phẩm:
  - Combo Ưu Đãi (200k)
```

**Kết quả kỳ vọng:**

- Combo: 200k → 170k
- Status: Hoạt động
- Hạn: 31/12/2025

---

## 🔄 Quy trình test toàn bộ

1. ✅ Build project: `npm run build`
2. ✅ Run dev server: `npm run dev`
3. ✅ Test Case 1-4: Thao tác trên admin
4. ✅ Test Case 5-8: Thao tác trên client
5. ✅ Test Edge Cases
6. ✅ Check console cho lỗi
7. ✅ Test trên các browser khác nhau
8. ✅ Test trên mobile (responsive)

---

## 📝 Checklist hoàn thiện

- [ ] Tất cả test case pass
- [ ] Không có console error
- [ ] Responsive trên mobile
- [ ] Build thành công
- [ ] Deploy lên production
- [ ] Monitor production 24h
