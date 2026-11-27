import { FaPizzaSlice, FaBars, FaHome, FaUsers, FaUser, FaUserCircle, FaCaretDown, FaBoxOpen, FaCashRegister, FaUserShield, FaMapMarkerAlt, FaWarehouse, FaTags } from "react-icons/fa";
import { BiSolidOffer } from "react-icons/bi";
import { IoNotificationsOutline } from "react-icons/io5";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import ModalAccount from "./ModalAccount";
import api from "../services/api";
import { syncSocketAuth } from "../services/socket";
import socket from "../services/socket";

const getNotificationStorageKey = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null");
    return `admin-notifications-${user?._id || user?.id || "current"}`;
  } catch (error) {
    console.error("Không thể đọc tài khoản để tải thông báo:", error);
    return "admin-notifications-current";
  }
};

const NOTIFICATION_LIMIT = 50;
const isStoredNotificationId = (id) => /^[a-f\d]{24}$/i.test(String(id || ""));

export default function AdminLayout() {
  const clientLoginUrl = `${import.meta.env.VITE_CLIENT_URL || "http://localhost:5173"}/login`;
  const navigate = useNavigate();

  const [showModal, setShowModal] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem(getNotificationStorageKey()) || "[]"
      );
      return Array.isArray(saved)
        ? saved
          .filter((item) => isStoredNotificationId(item?.id))
          .slice(0, NOTIFICATION_LIMIT)
        : [];
    } catch (error) {
      console.error("Không thể tải thông báo đã lưu:", error);
      return [];
    }
  });
  const [adminName, setAdminName] = useState("");
  const [role, setRole] = useState(
    () => JSON.parse(localStorage.getItem("user") || "null")?.role || "staff"
  );
  const notificationMenuRef = useRef(null);
  const notificationStorageKey = getNotificationStorageKey();
  const unreadCount = notifications.filter((item) => !item.read).length;

  useEffect(() => {
    try {
      localStorage.setItem(notificationStorageKey, JSON.stringify(notifications));
    } catch (error) {
      console.error("Không thể lưu thông báo:", error);
    }
  }, [notificationStorageKey, notifications]);

  useEffect(() => {
    const handleNotification = (notification) => {
      if (
        !notification?.title ||
        !notification?.message ||
        !isStoredNotificationId(notification.id)
      ) {
        return;
      }

      setNotifications((current) => {
        const existing = current.find((item) => item.id === notification.id);
        return [
          {
            ...notification,
            createdAt: notification.createdAt || new Date().toISOString(),
            read: existing?.read ?? false,
          },
          ...current.filter((item) => item.id !== notification.id),
        ].slice(0, NOTIFICATION_LIMIT);
      });
    };

    const fetchNotifications = async () => {
      try {
        const response = await api.get("/notifications");
        const loaded = response.data.data;
        if (!Array.isArray(loaded)) {
          throw new Error("Dữ liệu thông báo từ máy chủ không hợp lệ");
        }

        setNotifications((current) => {
          const merged = new Map(
            current
              .filter((item) => isStoredNotificationId(item.id))
              .map((item) => [item.id, item])
          );
          loaded.forEach((item) => {
            if (isStoredNotificationId(item.id)) merged.set(item.id, item);
          });
          return [...merged.values()]
            .sort(
              (first, second) =>
                new Date(second.createdAt).getTime() -
                new Date(first.createdAt).getTime()
            )
            .slice(0, NOTIFICATION_LIMIT);
        });
      } catch (error) {
        console.error("Không thể đồng bộ thông báo:", error);
      }
    };

    socket.on("store:notification", handleNotification);
    window.addEventListener("realtime:resync", fetchNotifications);
    fetchNotifications();
    return () => {
      socket.off("store:notification", handleNotification);
      window.removeEventListener("realtime:resync", fetchNotifications);
    };
  }, []);

  const markAllNotificationsRead = async () => {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((current) =>
        current.map((item) => ({ ...item, read: true }))
      );
    } catch (error) {
      console.error("Không thể đánh dấu đã đọc tất cả thông báo:", error);
      toast.error("Không thể cập nhật trạng thái thông báo");
    }
  };

  const markNotificationRead = async (notification) => {
    if (notification.read) return;

    try {
      await api.patch(`/notifications/${notification.id}/read`);
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, read: true } : item
        )
      );
    } catch (error) {
      console.error("Không thể đánh dấu thông báo đã đọc:", error);
      toast.error("Không thể cập nhật trạng thái thông báo");
    }
  };

  useEffect(() => {
    if (!showNotifications) return undefined;

    const handleOutsideClick = (event) => {
      if (!notificationMenuRef.current?.contains(event.target)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);
    return () => document.removeEventListener("pointerdown", handleOutsideClick);
  }, [showNotifications]);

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
    { icon: <FaTags />, label: "Danh mục", path: "/categories", roles: ["admin", "manager"] },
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
            <span className="brand-logo" aria-hidden="true">
              <FaPizzaSlice />
            </span>
            <h3>Admin Pizza</h3>
          </div>

          <div className="right">
            <FaBars className="menu-icon" aria-hidden="true" />
            <div className="notification-menu" ref={notificationMenuRef}>
              <button
                type="button"
                className="notification-button"
                aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`}
                aria-expanded={showNotifications}
                aria-haspopup="dialog"
                onClick={() => setShowNotifications((shown) => !shown)}
              >
                <IoNotificationsOutline aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="notification-badge">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className="notification-panel" role="dialog" aria-label="Thông báo cửa hàng">
                  <div className="notification-panel-header">
                    <strong>Thông báo</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                      >
                        Đánh dấu đã đọc
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="notification-empty">Chưa có thông báo nào.</p>
                  ) : (
                    <ul className="notification-list">
                      {notifications.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`notification-item${item.read ? "" : " unread"}`}
                            onClick={() => {
                              void markNotificationRead(item);
                              setShowNotifications(false);
                              if (item.path) {
                                const canOpenTarget =
                                  (item.path !== "/categories" || role !== "staff") &&
                                  (item.path !== "/staff" || role !== "staff") &&
                                  (!["/account", "/delivery-settings"].includes(item.path) ||
                                    role === "admin");
                                navigate(canOpenTarget ? item.path : "/");
                              }
                            }}
                          >
                            <span className="notification-item-title">{item.title}</span>
                            <span>{item.message}</span>
                            <time dateTime={item.createdAt}>
                              {new Date(item.createdAt).toLocaleString("vi-VN")}
                            </time>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <span className="topbar-divider" aria-hidden="true" />
            <div className="account-menu">
              <button
                type="button"
                className="user"
                aria-label={adminName ? `Tài khoản ${adminName}` : "Tài khoản quản trị"}
                aria-haspopup="true"
                aria-expanded={showModal}
                onClick={() => setShowModal((prev) => !prev)}
              >
                <FaUserCircle className="admin-avatar-icon" aria-hidden="true" />
                <span className="account-name">{adminName || "Admin"}</span>
                <FaCaretDown
                  className={`account-caret ${showModal ? "is-open" : ""}`}
                  aria-hidden="true"
                />
              </button>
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