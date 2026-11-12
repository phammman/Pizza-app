import {
  useEffect,
  useState,
} from "react";

import api from "../services/api";
import { logout } from "../services/auth";

import {
  FaUserCircle,
  FaEnvelope,
  FaPhone,
  FaLock,
  FaSave,
  FaCrown,
  FaClipboardList,
  FaMapMarkerAlt,
  FaCreditCard,
  FaGift,
  FaSignOutAlt,
  FaChevronRight,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";

import { toast } from "react-toastify";
import { Link, useNavigate } from "react-router-dom";

export default function Profile() {
  const navigate = useNavigate();

  const [user, setUser] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  // =========================
  // PASSWORD
  // =========================
  const [passwordData, setPasswordData] =
    useState({

      oldPassword: "",
      newPassword: "",
      confirmPassword: "",

    });

  const [visiblePasswords, setVisiblePasswords] = useState({});

  // =========================
  // FETCH USER
  // =========================
  const fetchProfile =
    async () => {

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        const res =
          await api.get(
            "/auth/profile",
            {
              headers: {
                Authorization:
                  `Bearer ${token}`,
              },
            }
          );

        setUser(
          res.data.data
        );

      } catch (error) {

        console.log(error);

        toast.error(
          "Không tải được thông tin"
        );

      } finally {

        setLoading(false);

      }

    };

  useEffect(() => {

    fetchProfile();

  }, []);

  // =========================
  // HANDLE INPUT
  // =========================
  const handleChange =
    (e) => {

      setPasswordData({

        ...passwordData,

        [e.target.name]:
          e.target.value,

      });

    };

  const togglePasswordVisibility = (field) => {
    setVisiblePasswords((current) => ({
      ...current,
      [field]: !current[field],
    }));
  };

  // =========================
  // CHANGE PASSWORD
  // =========================
  const handleChangePassword =
    async (e) => {

      e.preventDefault();

      if (
        passwordData.newPassword !==
        passwordData.confirmPassword
      ) {

        toast.error(
          "Mật khẩu xác nhận không khớp"
        );

        return;

      }

      try {

        const token =
          localStorage.getItem(
            "token"
          );

        await api.put(

          "/auth/change-password",

          {
            currentPassword: passwordData.oldPassword,
            oldPassword:
              passwordData.oldPassword,

            newPassword:
              passwordData.newPassword,

          },

          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }

        );

        toast.success(
          "Đổi mật khẩu thành công"
        );

        setPasswordData({

          oldPassword: "",
          newPassword: "",
          confirmPassword: "",

        });

      } catch (error) {

        console.log(error);

        toast.error(

          error.response?.data?.message ||

          "Đổi mật khẩu thất bại"

        );

      }

    };

  if (loading) {

    return (
      <h2 className="profile-loading">
        Đang tải...
      </h2>
    );

  }

  return (

    <div className="profile-page">

      {/* LEFT */}
      <aside className="profile-card">

        <div className="profile-avatar">

          <FaUserCircle />

        </div>

        <h2>
          {user?.name}
        </h2>

        <p>
          <FaCrown aria-hidden="true" />
          Thành viên hệ thống
        </p>

        <nav className="profile-nav" aria-label="Điều hướng tài khoản">
          <Link className="profile-nav-item active" to="/profile" aria-current="page">
            <FaUserCircle aria-hidden="true" />
            <span>Thông tin tài khoản</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </Link>
          <Link className="profile-nav-item" to="/my-orders">
            <FaClipboardList aria-hidden="true" />
            <span>Đơn hàng của tôi</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </Link>
          <div className="profile-nav-item profile-nav-item-muted" aria-disabled="true">
            <FaMapMarkerAlt aria-hidden="true" />
            <span>Địa chỉ của tôi</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </div>
          <div className="profile-nav-item profile-nav-item-muted" aria-disabled="true">
            <FaCreditCard aria-hidden="true" />
            <span>Thanh toán</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </div>
          <div className="profile-nav-item profile-nav-item-muted" aria-disabled="true">
            <FaGift aria-hidden="true" />
            <span>Ưu đãi của tôi</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </div>
          <button
            className="profile-nav-item profile-logout"
            type="button"
            onClick={async () => {
              try {
                await logout();
                toast.success("Đăng xuất thành công");
                navigate("/");
              } catch (error) {
                toast.error(error.response?.data?.message || "Không thể đăng xuất. Vui lòng thử lại.");
              }
            }}
          >
            <FaSignOutAlt aria-hidden="true" />
            <span>Đăng xuất</span>
            <FaChevronRight className="profile-nav-chevron" aria-hidden="true" />
          </button>
        </nav>

      </aside>

      {/* RIGHT */}
      <div className="profile-content">

        {/* INFO */}
        <div className="profile-section">

          <div className="profile-section-heading">
            <span className="profile-section-icon">
              <FaUserCircle aria-hidden="true" />
            </span>
            <div>
              <h3>Thông tin tài khoản</h3>
              <p>Quản lý thông tin cá nhân của bạn để nhận được trải nghiệm tốt nhất.</p>
            </div>
          </div>

          <div className="profile-info">

            <div className="info-item">

              <FaUserCircle className="info-icon" />

              <div className="info-label-value">

                <label>
                  Họ tên
                </label>

                <p>
                  {user?.name}
                </p>

              </div>

            </div>

            <div className="info-item">

              <FaEnvelope className="info-icon" />

              <div className="info-label-value">

                <label>
                  Email
                </label>

                <p>
                  {user?.email}
                </p>

              </div>

            </div>

            <div className="info-item">

              <FaPhone className="info-icon" />

              <div className="info-label-value">

                <label>
                  Số điện thoại
                </label>

                <p>
                  {user?.phone || "Chưa cập nhật"}
                </p>

              </div>

            </div>

          </div>

        </div>

        {/* CHANGE PASSWORD */}
        <div className="profile-section">

          <div className="profile-section-heading">
            <span className="profile-section-icon">
              <FaLock aria-hidden="true" />
            </span>
            <div>
              <h3>Đổi mật khẩu</h3>
              <p>Vui lòng nhập đầy đủ thông tin để đổi mật khẩu tài khoản của bạn.</p>
            </div>
          </div>

          <form
            className="password-form"
            onSubmit={handleChangePassword}
          >

            <div className="form-group">

              <div className="password-input">

                <FaLock className="password-lock" aria-hidden="true" />

                <div className="password-field">
                  <label htmlFor="oldPassword">Mật khẩu cũ</label>
                  <input
                    id="oldPassword"
                    type={visiblePasswords.oldPassword ? "text" : "password"}
                    name="oldPassword"
                    value={passwordData.oldPassword}
                    onChange={handleChange}
                    placeholder="Nhập mật khẩu cũ"
                    required
                  />
                </div>

                <button
                  className="password-visibility"
                  type="button"
                  aria-label={visiblePasswords.oldPassword ? "Ẩn mật khẩu cũ" : "Hiện mật khẩu cũ"}
                  onClick={() => togglePasswordVisibility("oldPassword")}
                >
                  {visiblePasswords.oldPassword ? <FaEyeSlash /> : <FaEye />}
                </button>

              </div>

            </div>

            <div className="form-group">

              <div className="password-input">

                <FaLock className="password-lock" aria-hidden="true" />

                <div className="password-field">
                  <label htmlFor="newPassword">Mật khẩu mới</label>
                  <input
                    id="newPassword"
                    type={visiblePasswords.newPassword ? "text" : "password"}
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handleChange}
                    placeholder="Nhập mật khẩu mới"
                    required
                  />
                </div>

                <button
                  className="password-visibility"
                  type="button"
                  aria-label={visiblePasswords.newPassword ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"}
                  onClick={() => togglePasswordVisibility("newPassword")}
                >
                  {visiblePasswords.newPassword ? <FaEyeSlash /> : <FaEye />}
                </button>

              </div>

            </div>

            <div className="form-group">

              <div className="password-input">

                <FaLock className="password-lock" aria-hidden="true" />

                <div className="password-field">
                  <label htmlFor="confirmPassword">Xác nhận mật khẩu</label>
                  <input
                    id="confirmPassword"
                    type={visiblePasswords.confirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handleChange}
                    placeholder="Nhập lại mật khẩu mới"
                    required
                  />
                </div>

                <button
                  className="password-visibility"
                  type="button"
                  aria-label={visiblePasswords.confirmPassword ? "Ẩn mật khẩu xác nhận" : "Hiện mật khẩu xác nhận"}
                  onClick={() => togglePasswordVisibility("confirmPassword")}
                >
                  {visiblePasswords.confirmPassword ? <FaEyeSlash /> : <FaEye />}
                </button>

              </div>

            </div>

            <button
              type="submit"
              className="save-btn"
            >

              <FaSave />

              Đổi mật khẩu

            </button>

          </form>

        </div>

      </div>

    </div>

  );

}