# Tổng quan hệ thống và phạm vi

Đối chiếu Activity theo lịch sử đơn đã phát hiện UC28 — Mua lại đơn hàng và UC29 — Sửa thông tin đơn hàng của tôi; danh mục Use Case hiện có 29 chức năng. UC04 OTP vẫn là hành vi dùng chung trong đăng ký/khôi phục.

## Kiến trúc đã đối chiếu

- `client/`: website khách hàng — thực đơn, tài khoản, giỏ, checkout, địa chỉ, đơn.
- `admin/`: quản trị/POS — dashboard, báo cáo, đơn, kho, nhân viên, accounts.
- `server/`: Express API, MongoDB models, auth/session middleware, nghiệp vụ.
- Dịch vụ ngoài: MoMo, SMTP Gmail, Photon Geocoding. MongoDB/Socket.IO là hạ tầng, không Actor ngoài.

## Nguyên tắc mô hình hóa

1. Chỉ đưa hành vi có UI/API/backend evidence vào use case.
2. Cây phân rã không tự động đồng nghĩa include/extend.
3. Package trong sơ đồ chi tiết là phạm vi tổng quát; ellipse là mục tiêu nghiệp vụ con.
4. Phân quyền đọc từ middleware/API; frontend guard/ẩn menu không thay thế backend.
5. Không sửa source ứng dụng.

## Điểm giới hạn

- Không thấy tích hợp hãng vận chuyển.
- Sổ quỹ POS có một phần số liệu cố định.
- README tham chiếu `docs/INVENTORY.md` nhưng file không tồn tại trong snapshot; kho được đối chiếu từ route/model/UI.

## Deliverables

- Tổng quan: `plantuml/00-system-overview.puml`.
- Chi tiết: một diagram cho từng UC trong `plantuml/`.
- Đặc tả: một file cho từng UC trong `specifications/`.
