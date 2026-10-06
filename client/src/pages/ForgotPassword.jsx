import { Fragment, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import { toast } from "react-toastify";


const STEPS = {
  EMAIL: 1,
  OTP: 2,
  PASSWORD: 3,
};

export default function ForgotPassword() {
  const navigate = useNavigate();

  const [step, setStep] = useState(STEPS.EMAIL);

  const [loadingOtp, setLoadingOtp] =
    useState(false);

  const [loadingSubmit, setLoadingSubmit] =
    useState(false);

  const [countdown, setCountdown] =
    useState(0);

  const [email, setEmail] = useState("");

  const [otp, setOtp] = useState("");

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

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

  // ===== GỬI OTP =====
  const handleSendOTP = async (e) => {
    e.preventDefault();

    if (!email.trim()) {
      return toast.error(
        "Vui lòng nhập email"
      );
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();

      setLoadingOtp(true);

      await api.post(
        "/auth/forgot-password/send-otp",
        { email: normalizedEmail }
      );

      setEmail(normalizedEmail);

      toast.success(
        "Đã gửi OTP về email của bạn"
      );

      setStep(STEPS.OTP);

      startCountdown();
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Gửi OTP thất bại"
      );
    } finally {
      setLoadingOtp(false);
    }
  };

  // ===== GỬI LẠI OTP =====
  const handleResendOTP = async () => {
    if (countdown > 0) return;

    try {
      setLoadingOtp(true);

      await api.post(
        "/auth/forgot-password/send-otp",
        { email: email.trim().toLowerCase() }
      );

      startCountdown();

      toast.success("Đã gửi lại OTP");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Gửi lại OTP thất bại"
      );
    } finally {
      setLoadingOtp(false);
    }
  };

  // ===== VERIFY OTP =====
  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      return toast.error(
        "Vui lòng nhập đủ 6 số OTP"
      );
    }

    try {
      const res = await api.post(
        "/auth/forgot-password/verify-otp",
        {
          email,
          otp,
        }
      );

      toast.success(res.data.message);

      setStep(STEPS.PASSWORD);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "OTP không đúng"
      );
    }
  };

  // ===== RESET PASSWORD =====
  const handleResetPassword = async (e) => {
    e.preventDefault();

    if (newPassword.length < 6) {
      return toast.error(
        "Mật khẩu tối thiểu 6 ký tự"
      );
    }

    if (
      newPassword !== confirmPassword
    ) {
      return toast.error(
        "Mật khẩu xác nhận không khớp"
      );
    }

    try {
      setLoadingSubmit(true);

      const res = await api.put(
        "/auth/reset-password",
        {
          email,
          otp,
          newPassword,
        }
      );

      toast.success(res.data.message);

      navigate("/login");
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Đặt lại mật khẩu thất bại"
      );
    } finally {
      setLoadingSubmit(false);
    }
  };

  return (
    <div className="forgot-page">
      <div className="forgot-card">
        <h2 className="forgot-title">
          Quên mật khẩu
        </h2>

        <p className="forgot-subtitle">
          Pizza App — Đặt lại mật khẩu của bạn
        </p>

        {/* STEP */}
        <div className="forgot-steps">
          {[
            {
              n: 1,
              label: "Email",
            },

            {
              n: 2,
              label: "Xác thực",
            },

            {
              n: 3,
              label: "Mật khẩu",
            },
          ].map((item, i, arr) => (
            <Fragment key={item.n}>
              <div
                className="forgot-step-item"
              >
                <div
                  className={`forgot-step-circle ${
                    step === item.n
                      ? "active"
                      : step > item.n
                      ? "done"
                      : ""
                  }`}
                >
                  {step > item.n
                    ? "✓"
                    : item.n}
                </div>

                <span
                  className={`forgot-step-label ${
                    step === item.n
                      ? "active"
                      : step > item.n
                      ? "done"
                      : ""
                  }`}
                >
                  {item.label}
                </span>
              </div>

              {i < arr.length - 1 && (
                <div
                  key={`line-${item.n}`}
                  className={`forgot-step-line ${
                    step > item.n
                      ? "done"
                      : ""
                  }`}
                />
              )}
            </Fragment>
          ))}
        </div>

        {/* STEP 1 */}
        {step === STEPS.EMAIL && (
          <form
            onSubmit={handleSendOTP}
          >
            <label className="forgot-label">
              Địa chỉ email
            </label>

            <input
              className="forgot-input"
              type="email"
              value={email}
              onChange={(e) =>
                setEmail(e.target.value)
              }
              placeholder="example@gmail.com"
              autoComplete="email"
              autoFocus
            />

            <p className="forgot-helper-text">
              Chúng tôi sẽ gửi mã OTP
              6 số đến email này.
            </p>

            <button
              className="forgot-btn-main"
              type="submit"
              disabled={loadingOtp}
            >
              {loadingOtp
                ? "Đang gửi..."
                : "Gửi mã OTP →"}
            </button>

            <button
              className="forgot-btn-back"
              type="button"
              onClick={() =>
                navigate("/login")
              }
            >
              ← Quay lại đăng nhập
            </button>
          </form>
        )}

        {/* STEP 2 */}
        {step === STEPS.OTP && (
          <div>
            <div className="forgot-info-box">
              📧 Mã OTP đã được gửi đến{" "}
              <strong>{email}</strong>.
              Kiểm tra hộp thư (kể cả
              Spam).
            </div>

            <label className="forgot-label">
              Nhập mã OTP (6 số)
            </label>

            <div className="forgot-otp-inputs">
              {[0, 1, 2, 3, 4, 5].map(
                (i) => (
                  <input
                    key={i}
                    id={`forgot-otp-${i}`}
                    className="forgot-otp-digit"
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={otp[i] || ""}
                    autoFocus={i === 0}
                    onChange={(e) => {
                      const val =
                        e.target.value.replace(
                          /\D/g,
                          ""
                        );

                      const arr =
                        otp.split("");

                      arr[i] = val;

                      const newOtp =
                        arr
                          .join("")
                          .slice(0, 6);

                      setOtp(newOtp);

                      if (val && i < 5) {
                        document
                          .getElementById(
                            `forgot-otp-${
                              i + 1
                            }`
                          )
                          ?.focus();
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key ===
                          "Backspace" &&
                        !otp[i] &&
                        i > 0
                      ) {
                        document
                          .getElementById(
                            `forgot-otp-${
                              i - 1
                            }`
                          )
                          ?.focus();
                      }
                    }}
                  />
                )
              )}
            </div>

            <div className="forgot-resend">
              {countdown > 0 ? (
                `Gửi lại sau ${countdown}s`
              ) : (
                <span
                  onClick={
                    handleResendOTP
                  }
                >
                  Gửi lại OTP
                </span>
              )}
            </div>

            <button
              className="forgot-btn-main"
              type="button"
              onClick={
                handleVerifyOTP
              }
            >
              Xác nhận OTP →
            </button>

            <button
              className="forgot-btn-back"
              type="button"
              onClick={() =>
                setStep(STEPS.EMAIL)
              }
            >
              ← Quay lại
            </button>
          </div>
        )}

        {/* STEP 3 */}
        {step === STEPS.PASSWORD && (
          <form
            onSubmit={
              handleResetPassword
            }
          >
            <div className="forgot-success-box">
              Email{" "}
              <strong>{email}</strong>{" "}
              đã xác thực thành công!
            </div>

            <label className="forgot-label">
              Mật khẩu mới
            </label>

            <input
              className="forgot-input"
              type="password"
              value={newPassword}
              onChange={(e) =>
                setNewPassword(
                  e.target.value
                )
              }
              placeholder="Tối thiểu 6 ký tự"
              autoComplete="new-password"
              autoFocus
            />

            <label className="forgot-label">
              Xác nhận mật khẩu
            </label>

            <input
              className="forgot-input"
              type="password"
              value={confirmPassword}
              onChange={(e) =>
                setConfirmPassword(
                  e.target.value
                )
              }
              placeholder="Nhập lại mật khẩu mới"
              autoComplete="new-password"
            />

            <button
              className="forgot-btn-main"
              type="submit"
              disabled={loadingSubmit}
            >
              {loadingSubmit
                ? "Đang cập nhật..."
                : "Đặt lại mật khẩu"}
            </button>

            <button
              className="forgot-btn-back"
              type="button"
              onClick={() =>
                setStep(STEPS.OTP)
              }
            >
              ← Quay lại
            </button>
          </form>
        )}

        <div className="forgot-login-link">
          Nhớ mật khẩu rồi?{" "}
          <Link to="/login">
            Đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}