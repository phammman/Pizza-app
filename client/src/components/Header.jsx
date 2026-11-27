import {
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import LogoImg from "../assets/logo.png";
import AccountIcon from "../assets/account-icon.png";

import { toast } from "react-toastify";

import {
  Link,
  NavLink,
  useNavigate,
} from "react-router-dom";

import CartIcon from "./CartIcon";
import HeaderDeliveryAddress from "./HeaderDeliveryAddress";

import api from "../services/api";
import { logout } from "../services/auth";

import {
  FaArrowRightFromBracket,
  FaArrowRight,
  FaCircleUser,
  FaUser,
  FaClipboardList,
  FaChevronDown,
  FaMagnifyingGlass,
  FaHouse,
  FaPercent,
  FaPizzaSlice,
  FaDrumstickBite,
  FaBowlFood,
  FaPlateWheat,
  FaEgg,
  FaLeaf,
  FaMartiniGlassCitrus,
} from "react-icons/fa6";

export default function Header() {

  const navigate = useNavigate();

  const [user, setUser] =
    useState(null);

  const [cartCount, setCartCount] =
    useState(0);

  const [showAccountMenu, setShowAccountMenu] =
    useState(false);

  // =========================
  // SEARCH
  // =========================
  const [keyword, setKeyword] =
    useState("");

  const [searchResults, setSearchResults] =
    useState([]);

  const [showDropdown, setShowDropdown] =
    useState(false);

  // refs
  const searchRef =
    useRef(null);

  const accountRef =
    useRef(null);

  // =========================
  // MENU
  // =========================
  const menuItems = [
    { name: "Trang chủ", path: "/", icon: <FaHouse /> },
    { name: "Khuyến mãi", path: "/promotion", icon: <FaPercent /> },
    { name: "Pizza", path: "/pizza", icon: <FaPizzaSlice /> },
    { name: "Gà ngon Vibe", path: "/chickenvibe", icon: <FaDrumstickBite /> },
    { name: "Nui bỏ lò", path: "/baked", icon: <FaBowlFood /> },
    { name: "Mì ý", path: "/pasta", icon: <FaPlateWheat /> },
    { name: "Khai vị", path: "/appetizer", icon: <FaEgg /> },
    { name: "Salad", path: "/salad", icon: <FaLeaf /> },
    { name: "Thức uống", path: "/drink", icon: <FaMartiniGlassCitrus /> },
  ];

  // =========================
  // LOAD USER
  // =========================
  const loadUser =
    useCallback(() => {

      const userData =
        localStorage.getItem("user");

      if (userData) {

        try {

          setUser(
            JSON.parse(userData)
          );

        } catch {

          setUser(null);

        }

      } else {

        setUser(null);

      }

    }, []);

  // =========================
  // FETCH CART
  // =========================
  const fetchCartCount =
    useCallback(async () => {

      const token =
        localStorage.getItem("token");

      if (!token) {

        setCartCount(0);

        return;

      }

      try {

        const res = await api.get(
          "/cart",
          {
            headers: {
              Authorization:
                `Bearer ${token}`,
            },
          }
        );

        const items =
          res.data.data?.items || [];

        const totalQty =
          items.reduce(
            (sum, item) =>
              sum + item.quantity,
            0
          );

        setCartCount(totalQty);

      } catch (error) {

        console.error(error);

        setCartCount(0);

      }

    }, []);

  // =========================
  // SEARCH
  // =========================
  const fetchSearch =
    async (value) => {

      try {

        if (!value.trim()) {

          setSearchResults([]);

          return;

        }

        const res =
          await api.get(
            `/products?search=${value}`
          );

        setSearchResults(
          res.data.data
        );

      } catch (error) {

        console.error(error);

      }

    };

  const handleSearchChange =
    (e) => {

      const value =
        e.target.value;

      setKeyword(value);

      fetchSearch(value);

      setShowDropdown(true);

    };

  const handleClickProduct =
    (id) => {

      setShowDropdown(false);

      setKeyword("");

      navigate(`/product/${id}`);

    };

  // =========================
  // CLICK OUTSIDE
  // =========================
  useEffect(() => {

    const handleClickOutside =
      (event) => {

        // search
        if (
          searchRef.current &&
          !searchRef.current.contains(
            event.target
          )
        ) {

          setShowDropdown(false);

        }

        // account
        if (
          accountRef.current &&
          !accountRef.current.contains(
            event.target
          )
        ) {

          setShowAccountMenu(false);

        }

      };

    document.addEventListener(
      "click",
      handleClickOutside
    );

    return () => {

      document.removeEventListener(
        "click",
        handleClickOutside
      );

    };

  }, []);

  // =========================
  // MOUNT
  // =========================
  useEffect(() => {

    loadUser();

    fetchCartCount();

  }, [
    loadUser,
    fetchCartCount,
  ]);

  // =========================
  // EVENTS
  // =========================
  useEffect(() => {

    const handleAuthChanged =
      () => {

        setShowAccountMenu(false);

        loadUser();

        fetchCartCount();

      };

    const handleCartChanged =
      () => {

        fetchCartCount();

      };

    window.addEventListener(
      "auth-changed",
      handleAuthChanged
    );

    window.addEventListener(
      "cart-changed",
      handleCartChanged
    );

    return () => {

      window.removeEventListener(
        "auth-changed",
        handleAuthChanged
      );

      window.removeEventListener(
        "cart-changed",
        handleCartChanged
      );

    };

  }, [
    loadUser,
    fetchCartCount,
  ]);

  // =========================
  // LOGOUT
  // =========================
  const handleLogout = async () => {

    setShowAccountMenu(false);

    try {
      await logout();
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể đăng xuất. Vui lòng thử lại.");
      return;
    }

    setUser(null);

    setCartCount(0);

    toast.success("Đăng xuất thành công");

    navigate("/");

  };

  return (
    <>
      <div className="header-shell">
        <div className="header">
          <Link to="/" className="brand-link">
            <div className="brand-text">
              <img className="logo-icon" src={LogoImg} alt="" />
              <div className="brand-copy">
                <strong>Manax</strong>
                <span>PIZZA &amp; MORE</span>
              </div>
            </div>
          </Link>

          <div className="search-wrapper" ref={searchRef}>
            <div className="input">
              <FaMagnifyingGlass className="search-icon" />
              <input
                type="text"
                placeholder="Tìm kiếm pizza, đồ ăn, thức uống..."
                value={keyword}
                onChange={handleSearchChange}
                onFocus={() => setShowDropdown(true)}
              />
              <button type="button">Tìm kiếm</button>
            </div>

            {showDropdown && searchResults.length > 0 && (
              <div className="search-dropdown">
                {searchResults.map((item) => (
                  <div
                    key={item._id}
                    className="search-item"
                    onClick={() => handleClickProduct(item._id)}
                  >
                    <img src={item.image} alt={item.name} />
                    <div>
                      <h4>{item.name}</h4>
                      <p>
                        {(item.price || item.sizes?.[0]?.price || 0).toLocaleString("vi-VN")}đ
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="header-tools">
            <HeaderDeliveryAddress user={user} />

            <div className="account-section">
              {!user ? (
                <Link
                  to="/login"
                  className="header-user"
                  onClick={() => setShowAccountMenu(false)}
                >
                  <span className="header-login-icon" aria-hidden="true">
                    <FaUser />
                  </span>
                  <span>Đăng nhập</span>
                  <FaArrowRight className="header-login-arrow" aria-hidden="true" />
                </Link>
              ) : (
                <div className="account-dropdown-wrapper" ref={accountRef}>
                  <button
                    type="button"
                    className="account-trigger"
                    onClick={() => setShowAccountMenu(!showAccountMenu)}
                  >
                    <img className="account-icon" src={AccountIcon} alt="Account" />
                    <b>{user.name}</b>
                    <FaChevronDown />
                  </button>

                  {showAccountMenu && (
                    <div className="account-dropdown">
                      <Link
                        to="/profile"
                        className="dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <FaCircleUser />
                        Tài khoản của tôi
                      </Link>

                      <Link
                        to="/my-orders"
                        className="dropdown-item"
                        onClick={() => setShowAccountMenu(false)}
                      >
                        <FaClipboardList />
                        Đơn hàng của tôi
                      </Link>

                      <button className="dropdown-item logout-btn" onClick={handleLogout}>
                        <FaArrowRightFromBracket />
                        Đăng xuất
                      </button>

                      <div className="dropdown-divider"></div>

                      <Link to="/terms" className="dropdown-bottom">
                        Điều khoản dịch vụ
                      </Link>

                      <Link to="/privacy" className="dropdown-bottom">
                        Chính sách bảo mật
                      </Link>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <nav className="topbar">
        <ul className="menu">
          {menuItems.map((item) => (
            <li key={item.name}>
              <NavLink
                to={item.path}
                className={({ isActive }) =>
                  isActive ? "menu-item active" : "menu-item"
                }
              >
                <span className="menu-icon">{item.icon}</span>
                <span>{item.name}</span>
              </NavLink>
            </li>
          ))}

          <li className="cart-menu-item">
            <CartIcon count={cartCount} />
          </li>
        </ul>
      </nav>
    </>
  );
}
