import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { showNotice } from "../services/notifications";


const STEPS = { INFO: 1, OTP: 2, PASSWORD: 3 };

export default function Register() {
  const navigate = useNavigate();
  const [step, setStep] = useState(STEPS.INFO);
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    otp: "",
    password: "",
    confirmPassword: "",
  });

  const [agree, setAgree] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Đếm ngược 60s để gửi lại OTP
  const startCountdown = () => {
    setCountdown(60);

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);
  };

  // =========================
  // BƯỚC 1 → Gửi OTP
  // =========================
  const handleSendOTP = async () => {
    if (!formData.name.trim())
      return showNotice("Vui lòng nhập họ và tên.", { type: "warning" });

    if (!formData.email.trim())
      return showNotice("Vui lòng nhập email.", { type: "warning" });

    try {
      setLoadingOtp(true);

      await api.post("/auth/send-otp", {
        email: formData.email,
      });

      setOtpSent(true);

      setStep(STEPS.OTP);

      startCountdown();
    } catch (error) {
      await showNotice(
        error.response?.data?.message ||
          "Gửi OTP thất bại",
        { type: "error" }
      );
    } finally {
      setLoadingOtp(false);
    }
  };

  // Gửi lại OTP
  const handleResendOTP = async () => {
    if (countdown > 0) return;

    try {
      setLoadingOtp(true);

      await api.post("/auth/send-otp", {
        email: formData.email,
      });

      startCountdown();

      await showNotice("Đã gửi lại mã OTP.", { type: "success" });
    } catch (error) {
      await showNotice(
        error.response?.data?.message ||
          "Gửi lại OTP thất bại",
        { type: "error" }
      );
    } finally {
      setLoadingOtp(false);
    }
  };

  // =========================
  // BƯỚC 2 → VERIFY OTP
  // =========================
  const handleVerifyOTP = async () => {
    if (
      !formData.otp ||
      formData.otp.length !== 6
    ) {
      return showNotice("Vui lòng nhập đủ 6 số OTP.", { type: "warning" });
    }

    try {
      const res = await api.post(
        "/auth/verify-otp",
        {
          email: formData.email,
          otp: formData.otp,
        }
      );

      await showNotice(res.data.message, { type: "success" });

      // chỉ sang bước password khi OTP đúng
      setStep(STEPS.PASSWORD);
    } catch (error) {
      await showNotice(
        error.response?.data?.message ||
          "OTP không đúng",
        { type: "error" }
      );
    }
  };

  // =========================
  // BƯỚC 3 → Đăng ký
  // =========================
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!agree)
      return showNotice("Bạn cần đồng ý điều khoản.", { type: "warning" });

    if (formData.password.length < 6)
      return showNotice("Mật khẩu tối thiểu 6 ký tự.", { type: "warning" });

    if (
      formData.password !==
      formData.confirmPassword
    ) {
      return showNotice("Mật khẩu xác nhận không khớp.", { type: "warning" });
    }

    try {
      setLoadingSubmit(true);

      const res = await api.post(
        "/auth/register",
        {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          otp: formData.otp,
        }
      );

      await showNotice(res.data.message, { type: "success" });

      navigate("/login");
    } catch (error) {
      await showNotice(
        error.response?.data?.message ||
          "Đăng ký thất bại",
        { type: "error" }
      );
    } finally {
      setLoadingSubmit(false);
    }
  };

  return (
    <div className="register-page">
      <div className="reg-card">
        <h2>Tạo tài khoản</h2>

        <p
          style={{
            fontSize: 13,
            color: "#888",
            marginTop: 4,
            marginBottom: 30,
          }}
        >
          Pizza App — Đặt đồ ăn nhanh,
          ngon, tiện
        </p>

        {/* STEP INDICATOR */}
        <div className="reg-steps">
          {[
            {
              n: 1,
              label: "Thông tin",
            },
            {
              n: 2,
              label: "Xác thực",
            },
            {
              n: 3,
              label: "Mật khẩu",
            },
          ].map(({ n, label }, i, arr) => (
            <>
              <div
                className="reg-step-item"
                key={n}
              >
                <div
                  className={`reg-step-circle ${
                    step === n
                      ? "active"
                      : step > n
                      ? "done"
                      : ""
                  }`}
                >
                  {step > n ? "✓" : n}
                </div>

                <span
                  className={`reg-step-label ${
                    step === n
                      ? "active"
                      : step > n
                      ? "done"
                      : ""
                  }`}
                >
                  {label}
                </span>
              </div>

              {i < arr.length - 1 && (
                <div
                  className={`reg-step-line ${
                    step > n ? "done" : ""
                  }`}
                  key={`line-${n}`}
                />
              )}
            </>
          ))}
        </div>

        {/* ===== BƯỚC 1 ===== */}
        {step === STEPS.INFO && (
          <div>
            <label className="reg-label">
              Họ và tên
            </label>

            <input
              className="reg-input"
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              placeholder="Nguyễn Văn A"
              autoComplete="name"
            />

            <label className="reg-label">
              Email
            </label>

            <div className="reg-row">
              <input
                className="reg-input"
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="example@gmail.com"
                autoComplete="email"
                style={{ flex: 1 }}
              />

              <button
                type="button"
                className="reg-btn-otp"
                onClick={handleSendOTP}
                disabled={loadingOtp}
              >
                {loadingOtp
                  ? "Đang gửi..."
                  : "Gửi OTP"}
              </button>
            </div>
          </div>
        )}

        {/* ===== BƯỚC 2 ===== */}
        {step === STEPS.OTP && (
          <div>
            <div className="reg-info-box">
              Mã OTP đã được gửi đến{" "}
              <strong>
                {formData.email}
              </strong>
              . Kiểm tra hộp thư (kể cả
              thư mục Spam).
            </div>

            <label className="reg-label">
              Nhập mã OTP (6 số)
            </label>

            <div className="reg-otp-inputs">
              {[0, 1, 2, 3, 4, 5].map(
                (i) => (
                  <input
                    key={i}
                    id={`otp-${i}`}
                    className="reg-otp-digit"
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={
                      formData.otp[i] ||
                      ""
                    }
                    onChange={(e) => {
                      const val =
                        e.target.value.replace(
                          /\D/g,
                          ""
                        );

                      const arr =
                        formData.otp.split(
                          ""
                        );

                      arr[i] = val;

                      const newOtp =
                        arr
                          .join("")
                          .slice(0, 6);

                      setFormData({
                        ...formData,
                        otp: newOtp,
                      });

                      if (val && i < 5) {
                        document
                          .getElementById(
                            `otp-${i + 1}`
                          )
                          ?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key ===
                          "Backspace" &&
                        !formData.otp[i] &&
                        i > 0
                      ) {
                        document
                          .getElementById(
                            `otp-${i - 1}`
                          )
                          ?.focus();
                      }
                    }}
                  />
                )
              )}
            </div>

            <div className="reg-resend">
              {countdown > 0 ? (
                `Gửi lại sau ${countdown}s`
              ) : (
                <>
                  <span
                    onClick={
                      handleResendOTP
                    }
                  >
                    Gửi lại OTP
                  </span>
                </>
              )}
            </div>

            <button
              className="reg-btn-main"
              type="button"
              onClick={handleVerifyOTP}
            >
              Xác nhận OTP →
            </button>

            <button
              className="reg-btn-back"
              type="button"
              onClick={() =>
                setStep(STEPS.INFO)
              }
            >
              ← Quay lại
            </button>
          </div>
        )}

        {/* ===== BƯỚC 3 ===== */}
        {step === STEPS.PASSWORD && (
          <form onSubmit={handleSubmit}>
            <div
              className="reg-info-box"
              style={{
                background: "#f0fdf4",
                borderColor: "#bbf7d0",
                color: "#166534",
              }}
            >
              Email{" "}
              <strong>
                {formData.email}
              </strong>{" "}
              đã xác thực thành công!
            </div>

            <label className="reg-label">
              Mật khẩu
            </label>

            <input
              className="reg-input"
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Tối thiểu 6 ký tự"
              autoComplete="new-password"
            />

            <label className="reg-label">
              Xác nhận mật khẩu
            </label>

            <input
              className="reg-input"
              type="password"
              name="confirmPassword"
              value={
                formData.confirmPassword
              }
              onChange={handleChange}
              placeholder="Nhập lại mật khẩu"
              autoComplete="new-password"
            />

            <div className="reg-checkbox-row">
              <input
                type="checkbox"
                id="agree"
                checked={agree}
                onChange={(e) =>
                  setAgree(
                    e.target.checked
                  )
                }
              />

              <label htmlFor="agree">
                Tôi đồng ý với{" "}
                <a href="/terms">
                  điều khoản sử dụng
                </a>
              </label>
            </div>

            <button
              className="reg-btn-main"
              type="submit"
              disabled={
                loadingSubmit
              }
            >
              {loadingSubmit
                ? "Đang đăng ký..."
                : "Hoàn tất đăng ký"}
            </button>

            <button
              className="reg-btn-back"
              type="button"
              onClick={() =>
                setStep(STEPS.OTP)
              }
            >
              ← Quay lại
            </button>
          </form>
        )}

        <div className="reg-login-link">
          Đã có tài khoản?{" "}
          <a href="/login">
            Đăng nhập
          </a>
        </div>
      </div>
    </div>
  );
}