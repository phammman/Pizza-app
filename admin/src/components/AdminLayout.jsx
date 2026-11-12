import { FaPizzaSlice, FaBars, FaSearch, FaHome, FaUsers, FaUser, FaBoxOpen, FaCashRegister, FaChevronDown, FaUserShield, FaMapMarkerAlt,FaWarehouse } from "react-icons/fa";
import { BiSolidOffer } from "react-icons/bi";
import userIcon from "../assets/userIcon.png";
import { NavLink, Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import ModalAccount from "./ModalAccount";
import api from "../services/api";
import { syncSocketAuth } from "../services/socket";
import { ROLE_LABEL } from "../untils/auth";

export default function AdminLayout() {
  const clientLoginUrl = `${import.meta.env.VITE_CLIENT_URL || "http://localhost:5173"}/login`;

  const [showModal, setShowModal] = useState(false);
  const [adminName, setAdminName] = useState("");
  const [role, setRole] = useState(
    () => JSON.parse(localStorage.getItem("user") || "null")?.role || "staff"
  );

  useEffect(() => {

    // Fetch từ API để lấy name/role mới nhất từ DB
    const fetchMe = async () => {
      try {
        const token = localStorage.getItem("token");

        if (!token) {
          window.location.href = clientLoginUrl;
          return;
        }

        const res = await api.get("/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const user = res.data.data;

        // Chỉ chặn khách hàng thường ("user"); admin/manager/staff đều được vào admin panel
        if (!["admin", "manager", "staff"].includes(user?.role)) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          syncSocketAuth();
          window.location.href = clientLoginUrl;
          return;
        }

        localStorage.setItem("user", JSON.stringify(user));
        setAdminName(user.name || "");
        setRole(user.role);
      } catch (error) {
        if (error.response?.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          syncSocketAuth();
          window.location.href = clientLoginUrl;
        } else {
          const user = JSON.parse(localStorage.getItem("user") || "{}");
          setAdminName(user?.name || "");
        }
      }
    };

    fetchMe();

  }, [clientLoginUrl]);

  const fullMenu = [
    { icon: <FaHome />, label: "Trang chủ", path: "/" },
    { icon: <BiSolidOffer />, label: "Khuyến mãi", path: "/promotion" },
    { icon: <FaBoxOpen />, label: "Sản phẩm", path: "/products" },
    { icon: <FaPizzaSlice />, label: "Đơn hàng", path: "/orders" },
    { icon: <FaWarehouse />, label: "Kho nguyên liệu", path: "/inventory" },
    { icon: <FaBars />, label: "Báo cáo", path: "/report" },
    { icon: <FaUsers />, label: "Nhân viên", path: "/staff", roles: ["admin", "manager"] },
    { icon: <FaUserShield />, label: "Phân quyền", path: "/permissions", roles: ["admin"] },
    { icon: <FaUser />, label: "Tài khoản", path: "/account", roles: ["admin"] },
    { icon: <FaCashRegister />, label: "POS", path: "/pos" },
    { icon: <FaMapMarkerAlt />, label: "Vị trí & giao hàng", path: "/delivery-settings", roles: ["admin"] },
  ];

  // Ẩn hẳn khỏi sidebar những mục không thuộc quyền của role hiện tại
  const menu = fullMenu.filter(
    (item) => !item.roles || item.roles.includes(role)
  );

  return (
    <div className="admin-container">
      <div className="sidebar">
        {menu.map((item) => (
          <div className="item-sidebar" key={item.path}>
            <NavLink
              to={item.path}
              className={({ isActive }) =>
                isActive ? "menu-item active" : "menu-item"
              }
            >
              {item.icon} {item.label}
            </NavLink>
          </div>
        ))}
      </div>

      <div className="main">
        <header className="topbar">
          <div className="left">
            <h3>Admin Pizza</h3>
            <FaBars className="menu-icon" />
          </div>

          <div className="right">
            <FaSearch className="search-icon" />

            <div
              className="user"
              onClick={() => setShowModal((prev) => !prev)}
            >
              <img src={userIcon} alt="user" />
              <span>
                {adminName}
                {role && role !== "admin" && (
                  <small style={{ marginLeft: 6, opacity: 0.7 }}>
                    ({ROLE_LABEL[role] || role})
                  </small>
                )}
              </span>
              <FaChevronDown />

              <div className={`modal-account ${showModal ? "show" : ""}`}>
                <ModalAccount />
              </div>
            </div>

          </div>
        </header>

        <div className="content-bar">
          <div className="content">
            <Outlet />
          </div>
        </div>
      </div>

      {showModal && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 999 }}
          onClick={() => setShowModal(false)}
        />
      )}

    </div>
  );
}