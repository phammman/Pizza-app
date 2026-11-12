# UC01–UC05 — Tài khoản và xác thực

## UC01 — Tạo tài khoản khách hàng

**Swimlane:** Khách hàng | Giao diện đăng ký | API/Auth + DB | SMTP Gmail  
**Dữ liệu:** tên, email, OTP 6 chữ số, mật khẩu, xác nhận mật khẩu, chấp thuận điều khoản; kết quả là tài khoản `user` đã xác minh hoặc thông báo lỗi.

**Activity và cạnh**

1. `● → A1` Khách hàng mở đăng ký và nhập tên/email.
2. `A1 → A2` Giao diện kiểm tra tên/email không rỗng.
3. `A2 → A1` `[thiếu dữ liệu]` Báo lỗi tại form, người dùng nhập lại.
4. `A2 → S1` `[hợp lệ]` Gửi `POST /auth/send-otp`.
5. `S1 → S2` API kiểm tra email đã tồn tại.
6. `S2 → A1` `[đã tồn tại]` Trả lỗi 400 “Email đã tồn tại”; giao diện báo lỗi.
7. `S2 → S3` `[chưa tồn tại]` Tạo OTP sáu số, lưu trong `global.otpStore[email]` với hạn 5 phút.
8. `S3 → M1` Gọi SMTP gửi OTP đăng ký.
9. `M1 → A1` `[gửi lỗi]` API trả lỗi; hiển thị lỗi, ở lại bước email.
10. `M1 → A3` `[gửi thành công]` Hiển thị bước nhập OTP; bộ đếm giao diện cho phép gửi lại sau 60 giây.
11. `A3 → A4` Khách hàng nhập OTP và xác nhận.
12. `A4 → A3` `[OTP không đủ 6 số]` Báo lỗi giao diện, cho nhập lại.
13. `A4 → S4` `[đủ 6 số]` Gửi `POST /auth/verify-otp`.
14. `S4 → A3` `[không có OTP / hết hạn / sai]` Trả lỗi 400; hiện thông báo và cho nhập lại/yêu cầu mã mới.
15. `S4 → A5` `[đúng OTP]` Báo xác minh thành công và chuyển sang bước đặt mật khẩu. Endpoint verify không xóa OTP và đăng ký vẫn kiểm tra lại OTP.
16. `A5 → A5` `[mật khẩu < 6 / xác nhận khác / chưa chấp thuận điều khoản]` Hiển thị lỗi cục bộ.
17. `A5 → S5` `[đạt điều kiện]` Gửi `POST /auth/register` cùng tên, email, mật khẩu, OTP.
18. `S5 → A5` `[OTP thiếu/sai/hết hạn hoặc email trùng]` Trả 400; giữ form để sửa/thử lại.
19. `S5 → D1` `[hợp lệ]` Hash mật khẩu, tạo user `isVerified: true`, xóa OTP.
20. `D1 → A6` Trả thành công; giao diện thông báo và điều hướng `/login`.
21. `A6 → ◎` Kết thúc đăng ký.

**Lưu ý source:** OTP đăng ký là dữ liệu trong bộ nhớ tiến trình, không dùng link kích hoạt. Gửi OTP đăng ký chưa có rate limit backend theo bằng chứng được rà.

## UC02 — Đăng nhập và đăng xuất

### Đăng nhập

**Swimlane:** Người dùng (Khách hàng/Nhân viên/Quản lý/Admin) | Giao diện | API/Auth + DB | Socket/ cửa sổ Admin  
**Dữ liệu:** email, mật khẩu, role; kết quả là JWT, session 7 ngày và user công khai.

`● → A1 Nhập email/mật khẩu và chấp thuận điều khoản → A2 kiểm tra điều khoản`

- `A2 → A1 [chưa chấp thuận]`: hiện lỗi, chưa gửi request.
- `A2 → S1 [đã chấp thuận]`: `POST /auth/login`.
- `S1 → A1 [không tìm thấy email]`: HTTP 400, “Email không tồn tại”.
- `S1 → A1 [tài khoản không hoạt động]`: HTTP 403 và thông báo khóa.
- `S1 → A1 [mật khẩu sai]`: HTTP 400.
- `S1 → S2 [hợp lệ]`: tạo `AuthSession`, ký JWT 7 ngày có `id`, `role`, `jti`.
- `S2 → A3`: client lưu token/user, đồng bộ xác thực Socket.IO và phát sự kiện cập nhật trạng thái/giỏ hàng.
- `A3 → W1 [role admin/manager/staff]`: thử chuyển thông tin xác thực sang cửa sổ Admin; nếu popup bị chặn, hiện lựa chọn mở trang quản trị.
- `A3 → A4 [role user]`: điều hướng trang chủ sau khoảng chờ giao diện.
- `W1/A4 → ◎`: kết thúc đăng nhập. Request lỗi đóng popup (nếu có) và hiện lỗi.

### Đăng xuất

**Swimlane:** Người dùng | Giao diện/Auth client | API/Auth + DB | Socket.IO

`● → A1 Chọn đăng xuất → S1 POST /auth/logout → S2 verify token và tìm session jti`

- `S2 → S3 [session khớp, chưa revoke]`: cập nhật `revokedAt`, ngắt socket thuộc `session_<jti>`, trả thành công.
- `S2 → S3 [không còn session]`: trả 401; client xem 401 là kết thúc phiên không fatal.
- `S2 → A2 [lỗi server/503]`: client không dọn local session, hiển thị lỗi.
- `S3 → A3`: xóa token/user/địa chỉ đang chọn, đồng bộ Socket.IO và phát sự kiện auth/cart.
- `A3 → A4`: giao diện xóa trạng thái người dùng và điều hướng trang chủ.
- `A4 → ◎`: kết thúc; backend bị revoke nếu tìm thấy session hợp lệ.

## UC03 — Khôi phục mật khẩu

**Swimlane:** Người dùng | Forgot Password UI | API/Auth + DB | SMTP Gmail  
**Dữ liệu:** email, OTP 6 số, mật khẩu mới/xác nhận; kết quả đổi mật khẩu và xóa OTP.

1. `● → A1` Nhập email; giao diện trim/lowercase.
2. `A1 → S1` `POST /auth/forgot-password/send-otp`.
3. `S1 → A1` `[email thiếu/không tồn tại]` Trả 400, hiện lỗi.
4. `S1 → A1` `[vượt giới hạn gửi]` Trả 429 kèm `Retry-After`; không gửi mã.
5. `S1 → S2 → M1` `[hợp lệ]` Tạo OTP, lưu 5 phút, gửi SMTP.
6. `M1 → A1` `[SMTP/server lỗi]` Trả lỗi, giữ bước email.
7. `M1 → A2` `[đã gửi]` Hiển thị nhập OTP; gửi lại sau bộ đếm giao diện 60 giây, vẫn áp dụng giới hạn server.
8. `A2 → A2` `[OTP không đủ 6 số]` Lỗi giao diện.
9. `A2 → S3` `[đủ 6 số]` `POST /auth/forgot-password/verify-otp`.
10. `S3 → A2` `[thiếu/hết hạn]` Trả 400; nhập lại hoặc xin mã mới.
11. `S3 → A2` `[sai, còn lượt]` Tăng failed attempts, trả 400 kèm số lượt còn.
12. `S3 → A1` `[sai lần thứ 5]` Xóa OTP, trả 429; bắt đầu lại bằng OTP mới.
13. `S3 → A3` `[đúng]` Chuyển form nhập mật khẩu; verify không cấp token reset, endpoint reset sẽ kiểm tra OTP lần nữa.
14. `A3 → A3` `[mật khẩu < 6 hoặc xác nhận khác]` Lỗi cục bộ.
15. `A3 → S4` `[hợp lệ]` `PUT /auth/reset-password` với email, OTP, mật khẩu mới.
16. `S4 → A3` `[OTP/user không hợp lệ hoặc lỗi]` Trả lỗi (user không thấy → 404); giữ form.
17. `S4 → A4` `[hợp lệ]` Kiểm tra lại OTP, hash và lưu mật khẩu, xóa OTP; thông báo thành công, chuyển `/login`.
18. `A4 → ◎` Kết thúc.

Giới hạn gửi: 3 lần/email hoặc 10 lần/IP trong cửa sổ 15 phút theo `passwordResetOtp.js`; OTP reset bị khóa sau 5 lần nhập sai.

## UC04 — Xác minh OTP email

Use Case này mô tả hoạt động dùng chung, không phải thao tác OTP riêng ngoài các luồng đăng ký/khôi phục.

**Swimlane:** Khách hàng | Giao diện gọi luồng | API/Auth | SMTP Gmail  
**Đầu vào:** email + OTP; **đầu ra:** thông báo đúng/sai/hết hạn. SMTP chỉ có cạnh gửi mã, không nối tới hoạt động backend kiểm tra OTP.

- Đăng ký: `● → yêu cầu OTP → SMTP gửi → người dùng nhập → POST /auth/verify-otp → API kiểm tra OTP tồn tại/hạn/mã → [đúng] cho phép sang bước tạo tài khoản | [sai/hết hạn/thiếu] báo lỗi, nhập lại`.
- Khôi phục: `● → yêu cầu OTP khôi phục → SMTP gửi → nhập OTP → POST /forgot-password/verify-otp → API kiểm tra → [đúng] cho phép sang form mật khẩu mới | [sai] tăng số lần thử → [đủ 5 lần] xóa OTP và dừng bằng 429 | [còn lượt] nhập lại`.
- Trong đăng ký, `POST /register` kiểm tra lại OTP (kể cả khi bước verify trước đó thành công); trong khôi phục, `PUT /reset-password` cũng xác minh OTP lần nữa. Không vẽ bước SMTP xác minh.

## UC05 — Xem hồ sơ và đổi mật khẩu cá nhân

**Swimlane:** Khách hàng | Profile UI | API/Auth + DB  
**Dữ liệu:** token; khi đổi mật khẩu có mật khẩu hiện tại/mới/xác nhận.

### Xem hồ sơ
`● → mở /profile → UI gọi GET /auth/profile với token → API verify token/session → [lỗi xác thực hoặc user không tồn tại] trả 401/503/404, UI báo “Không tải được thông tin” → ◎`

Nhánh thành công: API trả dữ liệu không gồm password → UI hiển thị tên/email/điện thoại (thiếu thì “Chưa cập nhật”) → `◎`. Đây là màn hình chỉ đọc.

### Đổi mật khẩu
`● → nhập mật khẩu cũ/mới/xác nhận → [mới và xác nhận khác] toast lỗi, không gọi API → nhập lại`

Nhánh hợp lệ: `PUT /auth/change-password → API xác thực session/tìm user → [user không có] 404 | [mật khẩu cũ sai] 400 | [đúng] bcrypt hash/lưu mật khẩu mới → success → UI báo thành công/xóa ba trường → ◎`.

Backend route không áp dụng kiểm tra độ dài 6 ký tự được nêu cho form quên mật khẩu và không revoke phiên hiện tại. `PUT /auth/update-profile` có trong backend nhưng chưa thấy UI gọi, không đưa cập nhật hồ sơ vào luồng đã xác nhận.

## Source chính

- [Register.jsx](../../client/src/pages/Register.jsx), [ForgotPassword.jsx](../../client/src/pages/ForgotPassword.jsx), [Profile.jsx](../../client/src/components/Profile.jsx), [Login.jsx](../../client/src/pages/Login.jsx), [auth.js](../../client/src/services/auth.js)
- [authRoute.js](../../server/src/routes/authRoute.js), [authMiddleware.js](../../server/src/middlewares/authMiddleware.js), [authSessionModel.js](../../server/src/models/authSessionModel.js), [passwordResetOtp.js](../../server/src/utils/passwordResetOtp.js), [mailService.js](../../server/src/services/mailService.js)
