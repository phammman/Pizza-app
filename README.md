<div align="center">

# 🍕 PizzaApp

**Hệ thống quản lý & bán Pizza trực tuyến — website đặt hàng, trang quản trị, POS tại quầy và quản lý kho nguyên liệu.**

![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2020-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-010101?logo=socket.io&logoColor=white)

[Tính năng](#-tính-năng) · [Kiến trúc](#-kiến-trúc) · [Bắt đầu nhanh](#-bắt-đầu-nhanh) · [Cấu hình](#-biến-môi-trường) · [API](#-api-tổng-quan) · [Lộ trình](#-lộ-trình-phát-triển)

</div>

---

## Mục lục

- [Giới thiệu](#-giới-thiệu)
- [Tính năng](#-tính-năng)
- [Ảnh minh họa](#-ảnh-minh-họa)
- [Kiến trúc](#-kiến-trúc)
- [Cấu trúc thư mục](#-cấu-trúc-thư-mục)
- [Bắt đầu nhanh](#-bắt-đầu-nhanh)
- [Biến môi trường](#-biến-môi-trường)
- [Phân quyền](#-phân-quyền)
- [API tổng quan](#-api-tổng-quan)
- [Realtime (Socket.IO)](#-realtime-socketio)
- [Thanh toán MoMo](#-thanh-toán-momo)
- [Scripts](#-scripts)
- [Triển khai](#-triển-khai)
- [Lưu ý bảo mật](#-lưu-ý-bảo-mật)
- [Lộ trình phát triển](#-lộ-trình-phát-triển)
- [Đóng góp](#-đóng-góp)
- [Giấy phép](#-giấy-phép)

## 📖 Giới thiệu

PizzaApp là ứng dụng full-stack (MERN) phục vụ toàn bộ vòng đời vận hành một cửa hàng Pizza:

- **Khách hàng** duyệt thực đơn, thêm giỏ hàng, đặt hàng và thanh toán (COD hoặc MoMo), theo dõi đơn.
- **Nhân viên / quản lý** xử lý đơn hàng theo thời gian thực, bán tại quầy bằng POS, quản lý sản phẩm, khuyến mãi, nhân sự, phân quyền và báo cáo.
- **Kho nguyên liệu** theo dõi tồn kho, nhập/xuất/điều chỉnh có lịch sử đầy đủ và cảnh báo nguyên liệu sắp hết.

Dự án gồm 3 ứng dụng độc lập trong cùng một repository (không dùng workspace):

| Thư mục | Vai trò | Cổng mặc định |
|---|---|---|
| [`server/`](server) | REST API + Socket.IO (Node.js, Express 5, MongoDB) | `5000` |
| [`client/`](client) | Website bán hàng cho khách (React + Vite) | `5173` |
| [`admin/`](admin) | Trang quản trị & POS (React + Vite + Ant Design) | `5714` |

## ✨ Tính năng

### Khách hàng (`client`)
- Đăng ký bằng **OTP qua email**, đăng nhập, quên/đặt lại mật khẩu, chỉnh sửa hồ sơ, đổi mật khẩu.
- Thực đơn theo danh mục (Pizza, Chicken Vibe, Baked, Pasta, Appetizer, Salad, Drink), tìm kiếm, trang chi tiết sản phẩm.
- Giỏ hàng, thanh toán **COD** hoặc **MoMo**, lịch sử đơn hàng, hủy đơn.
- Giá khuyến mãi tự áp dụng theo thời hạn hiệu lực.

### Quản trị (`admin`)
| Module | Mô tả |
|---|---|
| **Dashboard** | Doanh thu, số đơn, thống kê tổng quan, biểu đồ |
| **Sản phẩm & danh mục** | CRUD sản phẩm, upload ảnh, quản lý danh mục |
| **Khuyến mãi** | Giảm theo `%` hoặc số tiền cố định, có thời gian bắt đầu/kết thúc |
| **Đơn hàng** | Danh sách, chi tiết, đổi trạng thái, nhận đơn mới realtime kèm âm thanh thông báo |
| **POS** | Bán tại quầy, tra cứu đơn, sổ quỹ (cashbook), thiết lập |
| **Báo cáo** | Báo cáo bán hàng |
| **Nhân viên & phân quyền** | CRUD nhân viên, gán vai trò, đặt lại mật khẩu; quản lý tài khoản (admin) |
| **🆕 Kho nguyên liệu** | Xem bên dưới |

### Kho nguyên liệu
> Quản lý **nguyên liệu** (bột, phô mai, thịt, rau củ, sốt, bao bì…), *không* quản lý tồn kho Pizza thành phẩm.

- **Tổng quan**: tổng nguyên liệu, sắp hết, hết hàng, giá trị tồn kho, biểu đồ nhập/xuất 7/14/30 ngày, giá trị tồn theo loại.
- **Danh sách nguyên liệu**: tìm kiếm **không phân biệt dấu** (gõ "bot mi" ra "Bột mì"), lọc theo loại / trạng thái sử dụng / mức tồn, sắp xếp, phân trang.
- **Nhập – xuất – điều chỉnh** qua *phiếu kho bất biến*; mọi biến động đều có lịch sử (tồn trước → sau, giá trị, lý do, người thực hiện).
- **Cảnh báo** sắp hết / hết hàng, kèm thông báo realtime tới các màn hình đang mở.
- Khóa / kích hoạt lại nguyên liệu; không cho xuất vượt tồn; có cơ chế khóa lạc quan (optimistic locking) để hai thao tác đồng thời không làm lệch số liệu.

Chi tiết nghiệp vụ, phân quyền và API: [`docs/INVENTORY.md`](docs/INVENTORY.md).

## 🖼 Ảnh minh họa

| Tổng quan kho | Danh sách nguyên liệu |
|---|---|
| ![Tổng quan kho](docs/screenshots/inventory-overview.png) | ![Danh sách nguyên liệu](docs/screenshots/inventory-list.png) |

<details>
<summary>Chi tiết nguyên liệu</summary>

![Chi tiết nguyên liệu](docs/screenshots/inventory-detail.png)

</details>

## 🏗 Kiến trúc

```mermaid
flowchart LR
    C["Client<br/>React + Vite :5173"] -- "REST /api" --> S
    A["Admin<br/>React + Vite :5714"] -- "REST /api" --> S
    C <-. "Socket.IO" .-> S
    A <-. "Socket.IO" .-> S
    S["Server<br/>Express 5 :5000"] --> DB[("MongoDB")]
    S --> MOMO["MoMo Gateway"]
    S --> MAIL["SMTP (Gmail)<br/>OTP"]
```

**Tech stack**

| Tầng | Công nghệ |
|---|---|
| Backend | Node.js, Express 5, Mongoose 9, Socket.IO, JWT, bcryptjs, helmet, cors, morgan, multer, nodemailer |
| Admin | React 19, Vite, React Router 7, Ant Design 6, Recharts, SweetAlert2, React Toastify |
| Client | React 19, Vite, React Router 7, Lucide / React Icons, React Toastify |
| Dữ liệu | MongoDB |
| Tích hợp | MoMo (sandbox), Gmail SMTP (OTP) |

**Xác thực:** JWT (hạn 7 ngày) gửi qua header `Authorization: Bearer <token>`. Tài khoản `admin` / `manager` / `staff` đăng nhập tại `client` sẽ được chuyển sang `admin` (đăng nhập một lần).

## 📁 Cấu trúc thư mục

```text
PizzaApp/
├── server/
│   ├── src/
│   │   ├── config/          # Kết nối MongoDB
│   │   ├── constants/       # Hằng số dùng chung (kho nguyên liệu)
│   │   ├── controllers/     # Xử lý nghiệp vụ (product, payment, inventory)
│   │   ├── middlewares/     # verifyToken, requireRole
│   │   ├── models/          # Mongoose schemas
│   │   ├── routes/          # Khai báo endpoint theo module
│   │   ├── seeds/           # Dữ liệu mẫu (kho nguyên liệu)
│   │   ├── utils/           # Helper
│   │   ├── app.js           # Cấu hình Express
│   │   └── server.js        # HTTP server + Socket.IO
│   ├── uploads/             # Ảnh sản phẩm tải lên
│   └── .env.example
├── admin/
│   └── src/
│       ├── components/      # AdminLayout, RequireRole, modal dùng chung
│       ├── pages/           # products, orders, pos, staff, inventory, ...
│       ├── services/        # api (axios), socket
│       ├── style/           # CSS theo module
│       └── untils/          # auth, tiện ích
├── client/
│   └── src/
│       ├── pages/           # Home, Pizza, ShoppingCart, Checkout, ...
│       └── services/
└── docs/
    ├── INVENTORY.md         # Tài liệu module kho
    └── screenshots/
```

## 🚀 Bắt đầu nhanh

### Yêu cầu

- **Node.js ≥ 20.19** (khuyến nghị bản LTS mới nhất) và npm
- **MongoDB ≥ 6.0** — chạy local hoặc dùng [MongoDB Atlas](https://www.mongodb.com/atlas)
- *(Tùy chọn)* Gmail có *App Password* để gửi OTP; tài khoản [MoMo sandbox](https://developers.momo.vn) để thử thanh toán

### 1. Clone & cài đặt

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>

# Cài dependency cho cả 3 ứng dụng
(cd server && npm install)
(cd admin  && npm install)
(cd client && npm install)
```

### 2. Cấu hình môi trường

```bash
cd server
cp .env.example .env      # Windows (cmd): copy .env.example .env
```

Mở `server/.env` và điền giá trị thật — xem [Biến môi trường](#-biến-môi-trường).

### 3. Chạy ở chế độ phát triển

Mở 3 terminal:

```bash
# Terminal 1 — API (http://localhost:5000)
cd server && npm run dev

# Terminal 2 — Website khách hàng (http://localhost:5173)
cd client && npm run dev

# Terminal 3 — Trang quản trị (http://localhost:5714)
cd admin && npm run dev
```

> ⚠️ Địa chỉ API hiện được khai báo trực tiếp là `http://localhost:5000` trong mã nguồn (xem [Lộ trình](#-lộ-trình-phát-triển)). Hãy giữ nguyên các cổng trên khi chạy local — CORS của server chỉ cho phép `5173` và `5714`.

### 4. Tạo tài khoản quản trị đầu tiên

Hệ thống chưa có script tạo admin. Hãy đăng ký một tài khoản qua website (`http://localhost:5173/register`), rồi nâng quyền trong MongoDB:

```js
// mongosh
use <ten_database>
db.users.updateOne({ email: "ban@example.com" }, { $set: { role: "admin" } })
```

Đăng nhập lại tại `http://localhost:5173/login` — tài khoản `admin` / `manager` / `staff` sẽ được tự động chuyển sang trang quản trị.

### 5. (Tùy chọn) Nạp dữ liệu mẫu cho kho nguyên liệu

```bash
cd server
npm run seed:inventory              # chỉ chạy khi kho đang trống
npm run seed:inventory -- --force   # xóa kho nguyên liệu và tạo lại
```

## 🔐 Biến môi trường

Khai báo trong `server/.env` (mẫu: [`server/.env.example`](server/.env.example)).

| Biến | Bắt buộc | Mô tả |
|---|:---:|---|
| `PORT` | | Cổng API (mặc định `5000`) |
| `MONGO_URI` | ✅ | Chuỗi kết nối MongoDB |
| `JWT_SECRET` | ✅ | Khóa ký JWT — dùng chuỗi ngẫu nhiên dài (≥ 32 ký tự) |
| `CLIENT_URL` | | URL website khách hàng, ví dụ `http://localhost:5173` |
| `EMAIL_USER` | ⚠️ | Gmail dùng gửi OTP (đăng ký / quên mật khẩu) |
| `EMAIL_PASS` | ⚠️ | **App Password** của Gmail (không phải mật khẩu đăng nhập) |
| `MOMO_ENDPOINT` | ⚠️ | Endpoint tạo giao dịch MoMo (sandbox: `https://test-payment.momo.vn/v2/gateway/api/create`) |
| `MOMO_PARTNER_CODE` | ⚠️ | Mã đối tác MoMo |
| `MOMO_ACCESS_KEY` | ⚠️ | Access key MoMo |
| `MOMO_SECRET_KEY` | ⚠️ | Secret key MoMo |
| `MOMO_RETURN_URL` | ⚠️ | URL khách được chuyển về sau khi thanh toán |
| `MOMO_NOTIFY_URL` | ⚠️ | URL công khai nhận IPN, dạng `https://<domain>/api/orders/momo/ipn` |

⚠️ = chỉ bắt buộc khi dùng tính năng tương ứng (OTP email hoặc thanh toán MoMo).

## 👥 Phân quyền

Hệ thống có 4 vai trò: `user` (khách hàng), `staff`, `manager`, `admin`. Chỉ `admin`, `manager`, `staff` được vào trang quản trị.

| Chức năng | admin | manager | staff |
|---|:---:|:---:|:---:|
| Xem dashboard, danh sách đơn hàng, kho nguyên liệu | ✅ | ✅ | ✅ |
| Thêm / sửa / xóa sản phẩm | ✅ | ✅ | — |
| Thêm / sửa / khóa nguyên liệu, lập phiếu kho | ✅ | ✅ | — |
| Quản lý nhân viên | ✅ | ✅ | — |
| Đổi vai trò nhân viên | ✅ | — | — |
| Quản lý tài khoản người dùng (`/accounts`) | ✅ | — | — |

> Quyền được kiểm tra ở **cả hai phía**: middleware `requireRole(...)` trên API (nguồn sự thật) và `RequireRole` trên giao diện admin. Xem chi tiết từng endpoint trong `server/src/routes/`.

## 📡 API tổng quan

Base URL: `http://localhost:5000/api` · Định dạng JSON · Xác thực: `Authorization: Bearer <token>`

| Nhóm | Prefix | Endpoint chính |
|---|---|---|
| Xác thực | `/auth` | `POST /register`, `POST /login`, `POST /send-otp`, `POST /verify-otp`, `POST /forgot-password/send-otp`, `POST /forgot-password/verify-otp`, `PUT /reset-password`, `GET /me`, `GET /profile`, `PUT /update-profile`, `PUT /change-password` |
| Danh mục | `/categories` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Sản phẩm | `/products` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Giỏ hàng | `/cart` | `GET /`, `POST /`, `PUT /update`, `DELETE /:productId` |
| Đơn hàng | `/orders` | `POST /checkout`, `GET /my-orders`, `GET /admin/all`, `GET /pos-orders`, `GET /:id`, `PATCH /:id/cancel`, `PUT /:id/status`, `POST /pos`, `GET /momo/return`, `POST /momo/ipn` |
| Dashboard | `/dashboard` | `GET /stats` |
| Nhân viên | `/employees` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PUT /:id/role`, `PUT /reset-password/:id`, `DELETE /:id` |
| Tài khoản | `/accounts` | `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `PATCH /:id/status`, `PUT /:id/password` |
| **Kho nguyên liệu** | `/inventory` | `GET /meta`, `GET /dashboard`, `GET /ingredients`, `GET /ingredients/:id`, `POST /ingredients`, `PUT /ingredients/:id`, `PATCH /ingredients/:id/status`, `GET /transactions`, `POST /transactions` |

Module kho trả lỗi theo định dạng thống nhất:

```json
{ "success": false, "message": "Không đủ tồn kho: hiện chỉ còn 4 kg" }
```

Tham số đầy đủ của module kho: [`docs/INVENTORY.md`](docs/INVENTORY.md).

## ⚡ Realtime (Socket.IO)

| Sự kiện | Phạm vi | Mục đích |
|---|---|---|
| `new_order` | broadcast | Có đơn hàng mới |
| `order_updated` | broadcast | Đơn đổi trạng thái / thông tin |
| `order_cancelled` | broadcast | Đơn bị hủy |
| `order_status_updated`, `order_info_updated` | phòng `user_<id>` | Báo riêng cho khách hàng sở hữu đơn |
| `inventory_updated` | broadcast | Dữ liệu kho thay đổi — các màn hình đang mở tự tải lại |
| `inventory_alert` | broadcast | Nguyên liệu vừa chuyển sang *sắp hết* / *hết hàng* |

## 💳 Thanh toán MoMo

1. Đăng ký tài khoản sandbox tại [MoMo Developers](https://developers.momo.vn) và điền các biến `MOMO_*`.
2. MoMo gọi IPN về server của bạn nên `MOMO_NOTIFY_URL` phải là **URL công khai**. Khi phát triển local, dùng tunnel:

   ```bash
   ngrok http 5000
   # MOMO_NOTIFY_URL=https://<id>.ngrok-free.app/api/orders/momo/ipn
   ```
3. Chọn phương thức *MoMo* khi thanh toán. Khi IPN báo thành công (`resultCode = 0`), đơn được chuyển sang `paid` / `confirmed`; IPN lặp lại cho đơn đã thanh toán được bỏ qua an toàn.

## 🧰 Scripts

| Ứng dụng | Lệnh | Mô tả |
|---|---|---|
| server | `npm run dev` | Chạy với nodemon (tự khởi động lại) |
| server | `npm start` | Chạy production |
| server | `npm run seed:inventory` | Nạp dữ liệu mẫu kho nguyên liệu |
| admin / client | `npm run dev` | Dev server Vite |
| admin / client | `npm run build` | Build production vào `dist/` |
| admin / client | `npm run preview` | Xem thử bản build |
| admin / client | `npm run lint` | ESLint |

## 🌐 Triển khai

1. **Database**: dùng MongoDB Atlas hoặc cluster riêng; giới hạn IP được phép truy cập.
2. **Server**: đặt `NODE_ENV=production`, cấu hình đầy đủ `.env` trên máy chủ (không commit), chạy `npm start` dưới process manager như PM2 hoặc container; đặt sau reverse proxy HTTPS (Nginx / Caddy). Lưu thư mục `server/uploads/` trên volume bền vững.
3. **Frontend**: chạy `npm run build` trong `admin/` và `client/`, phục vụ thư mục `dist/` bằng Nginx hoặc dịch vụ static hosting.
4. **Trước khi lên production** cần thay các địa chỉ `localhost` đang khai báo cứng: URL API và Socket.IO trong `services/` của `admin` và `client`, danh sách `origin` CORS trong `server/src/app.js`, các URL chuyển hướng đăng nhập trong `admin/`.

## 🛡 Lưu ý bảo mật

- **Không commit `server/.env`** (đã nằm trong `.gitignore`). Nếu từng lỡ commit khóa thật (JWT, Gmail, MoMo), hãy **thay mới ngay** và xóa khỏi lịch sử git.
- Mật khẩu được băm bằng `bcryptjs`; API dùng `helmet` và CORS theo danh sách origin.
- Token hiện được truyền từ `client` sang `admin` qua query string khi chuyển trang — chấp nhận được ở môi trường dev, nhưng nên thay thế trước khi production (xem [Lộ trình](#-lộ-trình-phát-triển)).
- Luôn dùng HTTPS ở production.

## 🗺 Lộ trình phát triển

- [ ] Đưa URL API / Socket / CORS vào biến môi trường (`VITE_API_URL`, `CORS_ORIGINS`)
- [ ] Rà soát và chuẩn hóa kiểm soát quyền cho toàn bộ endpoint ghi dữ liệu
- [ ] Thay cơ chế truyền token qua URL bằng cookie `httpOnly` hoặc trang đăng nhập riêng cho admin
- [ ] Script tạo tài khoản admin đầu tiên (`npm run seed:admin`)
- [ ] Kiểm thử tự động (Jest + Supertest cho API, Vitest cho UI) và CI bằng GitHub Actions
- [ ] Docker Compose (server + MongoDB + 2 frontend)
- [ ] **Công thức món (BOM)**: tự trừ kho nguyên liệu khi bán Pizza
- [ ] Xuất báo cáo kho ra Excel / PDF; theo dõi hạn sử dụng và lô hàng
- [ ] Tài liệu API bằng OpenAPI / Swagger

## 🤝 Đóng góp

Mọi đóng góp đều được chào đón.

1. Fork repository và tạo nhánh từ `main`: `git checkout -b feat/ten-tinh-nang`
2. Commit theo chuẩn [Conventional Commits](https://www.conventionalcommits.org/) — ví dụ `feat(inventory): thêm lọc theo nhà cung cấp`, `fix(orders): sửa lỗi hủy đơn`
3. Chạy `npm run lint` ở `admin/` và `client/` trước khi push
4. Mở Pull Request mô tả rõ thay đổi, kèm ảnh chụp nếu có thay đổi giao diện

## 📄 Giấy phép

Repository chưa khai báo giấy phép; theo mặc định mọi quyền được bảo lưu cho tác giả. Hãy thêm file `LICENSE` (ví dụ [MIT](https://choosealicense.com/licenses/mit/)) nếu muốn cho phép người khác sử dụng lại mã nguồn.
