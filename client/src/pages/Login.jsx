import { useEffect, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../services/api";
import { toast } from "react-toastify";
import { syncSocketAuth } from "../services/socket";

const adminUrl = new URL(import.meta.env.VITE_ADMIN_URL || "http://localhost:5714");

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [adminLaunchAvailable, setAdminLaunchAvailable] = useState(false);
  const adminWindow = useRef(null);
  const pendingAdminAuth = useRef(null);
  const adminHandoffRequested = useRef(false);

  const sendAdminHandoff = () => {
    const popup = adminWindow.current;
    if (
      !popup ||
      popup.closed ||
      !pendingAdminAuth.current ||
      !adminHandoffRequested.current
    ) {
      return;
    }

    popup.postMessage(
      {
        type: "admin-auth-handoff",
        ...pendingAdminAuth.current,
      },
      adminUrl.origin,
    );
  };

  useEffect(() => {
    const handleAdminMessage = (event) => {
      if (
        event.origin !== adminUrl.origin ||
        event.source !== adminWindow.current
      ) {
        return;
      }

      if (event.data?.type === "admin-auth-handoff-request") {
        adminHandoffRequested.current = true;
        sendAdminHandoff();
      }

      if (event.data?.type === "admin-auth-handoff-complete") {
        pendingAdminAuth.current = null;
        adminHandoffRequested.current = false;
        setAdminLaunchAvailable(false);
      }
    };

    window.addEventListener("message", handleAdminMessage);
    return () => window.removeEventListener("message", handleAdminMessage);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!agree) {
      toast.error("Bạn cần đồng ý các điều khoản");
      return;
    }

    const openedAdminWindow = window.open("about:blank", "_blank");
    adminWindow.current = openedAdminWindow;
    pendingAdminAuth.current = null;
    adminHandoffRequested.current = false;

    try {
      const res = await api.post("/auth/login", {
        email,
        password,
      });

      if (!res.data.token) {
        openedAdminWindow?.close();
        adminWindow.current = null;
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
        pendingAdminAuth.current = {
          token: res.data.token,
          user: res.data.user,
        };
        if (openedAdminWindow) {
          openedAdminWindow.location.replace(adminUrl.href);
          sendAdminHandoff();
        } else {
          setAdminLaunchAvailable(true);
          toast.info("Cho phép cửa sổ bật lên rồi chọn “Mở trang quản trị”.");
        }
      } else {
        openedAdminWindow?.close();
        adminWindow.current = null;
        setTimeout(() => {
          navigate("/");

          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }, 1500);
      }
    } catch (error) {
      openedAdminWindow?.close();
      adminWindow.current = null;
      pendingAdminAuth.current = null;
      adminHandoffRequested.current = false;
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
        {adminLaunchAvailable && (
          <button
            className="login-btn"
            type="button"
            onClick={() => {
              const popup = window.open("about:blank", "_blank");
              adminWindow.current = popup;
              adminHandoffRequested.current = false;
              if (popup) {
                setAdminLaunchAvailable(false);
                popup.location.replace(adminUrl.href);
              }
            }}
          >
            Mở trang quản trị
          </button>
        )}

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