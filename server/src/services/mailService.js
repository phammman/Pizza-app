const nodemailer = require("nodemailer");

// =============================
// LẤY CẤU HÌNH TỪ .env
// (dùng trim() để tránh lỗi do copy App Password của Google
//  dính khoảng trắng, xuống dòng khi dán vào file .env)
// =============================
function getEmailConfig() {
  const user = process.env.EMAIL_USER?.trim();
  const pass = process.env.EMAIL_PASS?.trim().replace(/\s+/g, "");

  return { user, pass };
}

// =============================
// TẠO TRANSPORTER "LAZY"
// Không tạo ngay lúc require file (lúc đó .env có thể chưa load xong),
// mà chỉ tạo khi thực sự cần gửi mail -> luôn đọc được EMAIL_USER/EMAIL_PASS mới nhất.
// =============================
function createTransporter() {
  const { user, pass } = getEmailConfig();

  if (!user || !pass) {
    const err = new Error(
      "Thiếu cấu hình email: chưa có EMAIL_USER hoặc EMAIL_PASS trong file .env của server. " +
        "Tạo file server/.env (copy từ .env.example) và điền EMAIL_USER = địa chỉ Gmail, " +
        "EMAIL_PASS = Mật khẩu ứng dụng (App Password) 16 ký tự của Gmail (KHÔNG dùng mật khẩu đăng nhập Gmail thường)."
    );
    err.code = "EMAIL_CONFIG_MISSING";
    throw err;
  }

  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true, // dùng SSL trực tiếp, tránh lỗi kết nối ở một số mạng/máy chủ khi dùng "service: gmail" + STARTTLS
    auth: { user, pass },
  });
}

const sendOTPEmail = async (email, otp, purpose = "register") => {
  const transporter = createTransporter();

  const subject =
    purpose === "reset-password"
      ? "Mã OTP đặt lại mật khẩu - Pizza App"
      : "Mã OTP đăng ký tài khoản - Pizza App";

  const heading =
    purpose === "reset-password"
      ? "Mã OTP đặt lại mật khẩu của bạn"
      : "Mã OTP của bạn";

  try {
    const info = await transporter.sendMail({
      from: `"Pizza App" <${getEmailConfig().user}>`,
      to: email,
      subject,
      html: `
        <div style="font-family:sans-serif">
          <h2>${heading}</h2>
          <h1 style="color:red">${otp}</h1>
          <p>Mã có hiệu lực trong 5 phút.</p>
          <p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
        </div>
      `,
    });

    return info;
  } catch (error) {
    // Log chi tiết để dễ tìm nguyên nhân thật (sai App Password, chưa bật 2FA,
    // tài khoản Gmail bị chặn, mạng chặn cổng SMTP, v.v.)
    console.error("SEND MAIL ERROR:", {
      code: error.code,
      command: error.command,
      responseCode: error.responseCode,
      message: error.message,
    });

    throw error;
  }
};

module.exports = {
  sendOTPEmail,
};
