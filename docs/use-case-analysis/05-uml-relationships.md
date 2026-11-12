# Quan hệ UML

## Quan hệ được mô hình hóa

| Nguồn | Loại | Đích | Điều kiện | Chiều mũi tên | Giải thích |
|---|---|---|---|---|---|
| UC01.2 — Hoàn tất đăng ký | `<<include>>` | UC01.3 — Xác minh OTP đăng ký | Đăng ký phải qua xác minh OTP. | UC01.2 → UC01.3 | Mã OTP là hành vi bắt buộc trước tạo user. |
| UC03.2 — Đặt mật khẩu mới | `<<include>>` | UC03.3 — Xác minh OTP khôi phục | OTP hợp lệ mới được lưu mật khẩu. | UC03.2 → UC03.3 | Mũi tên từ cơ sở đến UC được include. |
| UC10.3 — Tạo đơn trực tuyến | `<<include>>` | UC10.2 — Tính phí giao hàng trong checkout | Checkout giao tận nơi tính phí trước tổng. | UC10.3 → UC10.2 | Hành vi cần thiết của checkout đã xác nhận. |
| UC10.4 — Thanh toán MoMo cho đơn trực tuyến | `<<extend>>` | UC10.1 — Gửi yêu cầu đặt hàng trực tuyến | Chỉ khi chọn momo; COD không kích hoạt. | UC10.4 → UC10.1 | Mũi tên UC mở rộng về UC cơ sở. |
| UC15.3 — Thanh toán MoMo tại POS | `<<extend>>` | UC15.1 — Chọn mặt hàng và lập đơn POS | Chỉ khi chọn momo. | UC15.3 → UC15.1 | POS vẫn hoạt động không cần MoMo. |

## Không tạo quan hệ khác

- CRUD trong địa chỉ/giỏ/catalog/nhân viên/account là các mục tiêu ngang hàng, không bắt buộc nhau.
- Không include xác nhận phiếu nhập vào lập phiếu: phiếu có thể lưu nháp.
- Tiêu thụ nguyên liệu theo trạng thái đơn là backend behavior; retry thủ công là UC27.
- Không xác nhận Generalization giữa Actor hoặc Use Case.
- Không dùng extend cho hủy đơn trong sơ đồ: điều kiện hủy được mô tả trong UC13; không cần quan hệ để biểu diễn.
