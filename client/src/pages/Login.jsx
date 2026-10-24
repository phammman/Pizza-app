import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import { toast } from "react-toastify";
import { syncSocketAuth } from "../services/socket";


export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!agree) {
      toast.error("Bạn cần đồng ý các điều khoản");
      return;
    }

    try {
      const res = await api.post("/auth/login", {
        email,
        password,
      });

      if (!res.data.token) {
        toast.error("Backend chưa trả token");
        return;
      }

      localStorage.setItem("token", res.data.token);

      localStorage.setItem(
        "user",
        JSON.stringify(res.data.user)
      );

      syncSocketAuth();

      window.dispatchEvent(
        new Event("auth-changed")
      );

      window.dispatchEvent(
        new Event("cart-changed")
      );

      toast.success("Đăng nhập thành công");

      if (
        ["admin", "manager", "staff"].includes(
          res.data.user?.role
        )
      ) {
        window.location.href =
          `http://localhost:5714?token=${encodeURIComponent(res.data.token)}&user=${encodeURIComponent(JSON.stringify(res.data.user))}`;
      } else {
        setTimeout(() => {
          navigate("/");

          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }, 1500);
      }
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Đăng nhập thất bại"
      );
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h2 className="login-title">
          Đăng nhập
        </h2>

        <p className="login-subtitle">
          Pizza App — Chào mừng trở lại
        </p>

        <form onSubmit={handleSubmit}>
          <label className="login-label">
            Email
          </label>

          <input
            className="login-input"
            type="email"
            placeholder="Nhập email của bạn"
            value={email}
            onChange={(e) =>
              setEmail(e.target.value)
            }
            autoComplete="email"
          />

          <label className="login-label">
            Mật khẩu
          </label>

          <input
            className="login-input"
            type="password"
            placeholder="Nhập mật khẩu của bạn"
            value={password}
            onChange={(e) =>
              setPassword(e.target.value)
            }
            autoComplete="current-password"
          />

          <div className="login-forgot-wrapper">
            <Link
              to="/forgot-password"
              className="login-forgot-link"
            >
              Quên mật khẩu?
            </Link>
          </div>

          <div className="login-checkbox-row">
            <input
              type="checkbox"
              id="login-agree"
              checked={agree}
              onChange={(e) =>
                setAgree(e.target.checked)
              }
            />

            <label htmlFor="login-agree">
              Tôi đồng ý với{" "}
              <a
                href="/terms"
                className="login-terms-link"
              >
                điều khoản sử dụng
              </a>
            </label>
          </div>

          <button
            className="login-btn"
            type="submit"
          >
            Đăng nhập
          </button>
        </form>

        <div className="login-register-text">
          Chưa có tài khoản?{" "}
          <Link
            to="/register"
            className="login-register-link"
          >
            Đăng ký
          </Link>
        </div>
      </div>
    </div>
  );
}