import { FaUserCircle, FaSignOutAlt } from "react-icons/fa";
import { Link } from "react-router-dom";
import { syncSocketAuth } from "../services/socket";

export default function ModalAccount() {

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    syncSocketAuth();
    window.location.href = "http://localhost:5173/login";
  };

  return (
    <div className="dropdown">

      <Link to="/account" className="dropdown-item">
        <FaUserCircle className="icon" />
        <span>Tài khoản</span>
      </Link>

      <div
        className="dropdown-item logout"
        onClick={(e) => {
          e.stopPropagation(); // tránh trigger overlay đóng modal trước
          handleLogout();
        }}
      >
        <FaSignOutAlt className="icon" />
        <span>Đăng xuất</span>
      </div>

      <hr />

      <div className="dropdown-item">
        <span>Điều khoản dịch vụ</span>
      </div>

      <div className="dropdown-item">
        <span>Chính sách bảo mật</span>
      </div>

    </div>
  );
}