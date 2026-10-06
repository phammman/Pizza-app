import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { 
  FaCog, 
  FaShoppingCart, 
  FaHome, 
  FaBoxOpen, 
  FaFileInvoiceDollar 
} from "react-icons/fa";
import userIcon from "../assets/userIcon.png";

function PosLayout() {
  const savedTabs = localStorage.getItem("pos-tabs");
  const initialTabs = savedTabs
    ? JSON.parse(savedTabs)
    : [{ id: 1, name: "Đơn 1" }];
  const initialActiveTab = localStorage.getItem("pos-active-tab");

  const [search, setSearch] = useState("");
  const location = useLocation();
  const isPosPage = location.pathname === "/pos";

  const [tabs, setTabs] = useState(initialTabs);
  const [activeTab, setActiveTab] = useState(
    initialTabs.some((tab) => String(tab.id) === initialActiveTab)
      ? Number(initialActiveTab)
      : initialTabs[0]?.id || null,
  );
  const [editingTabId, setEditingTabId] = useState(null);
  const [editingTabName, setEditingTabName] = useState("");
  const [posSettings, setPosSettings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("pos-settings") || "{}");
    } catch {
      return {};
    }
  });
  const [isLocked, setIsLocked] = useState(false);
  const [unlockPin, setUnlockPin] = useState("");
  const [unlockError, setUnlockError] = useState("");

  useEffect(() => {
    const refreshSettings = () => {
      try {
        setPosSettings(JSON.parse(localStorage.getItem("pos-settings") || "{}"));
      } catch {
        setPosSettings({});
      }
    };
    window.addEventListener("pos-settings-updated", refreshSettings);
    return () => window.removeEventListener("pos-settings-updated", refreshSettings);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("pos-dark", posSettings.theme === "dark");
    return () => document.body.classList.remove("pos-dark");
  }, [posSettings.theme]);

  useEffect(() => {
    const minutes = Number(posSettings.autoLock || 0);
    if (!minutes) return undefined;
    let timer;
    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIsLocked(true), minutes * 60 * 1000);
    };
    ["mousemove", "mousedown", "keydown", "touchstart"].forEach((event) => window.addEventListener(event, resetTimer));
    resetTimer();
    return () => {
      window.clearTimeout(timer);
      ["mousemove", "mousedown", "keydown", "touchstart"].forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [posSettings.autoLock]);

  const unlock = (event) => {
    event.preventDefault();
    if (!posSettings.pin || unlockPin === posSettings.pin) {
      setIsLocked(false);
      setUnlockPin("");
      setUnlockError("");
    } else {
      setUnlockError("PIN không đúng");
    }
  };

  const handleAddTab = () => {
    const newId = Date.now();
    const newTab = {
      id: newId,
      name: `Đơn ${tabs.length + 1}`
    };
    setTabs(prev => [...prev, newTab]);
    setActiveTab(newId);
  };

  const handleRemoveTab = (id) => {
    const newTabs = tabs.filter(tab => tab.id !== id);
    if (id === activeTab) {
      setActiveTab(newTabs.length > 0 ? newTabs[newTabs.length - 1].id : null);
    }
    setTabs(newTabs);
    localStorage.removeItem(`pos-order-${id}`);
  };

  useEffect(() => {
    localStorage.setItem("pos-tabs", JSON.stringify(tabs));
  }, [tabs]);

  useEffect(() => {
    if (activeTab === null) {
      localStorage.removeItem("pos-active-tab");
    } else {
      localStorage.setItem("pos-active-tab", String(activeTab));
    }
  }, [activeTab]);

  const startEditingTab = (tab) => {
    if (tab.completed) return;
    setEditingTabId(tab.id);
    setEditingTabName(tab.name);
  };

  const saveTabName = () => {
    if (editingTabId === null) return;

    const nextName = editingTabName.trim();
    if (nextName) {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === editingTabId
            ? { ...tab, name: nextName, isNamed: true }
            : tab,
        ),
      );
    }

    setEditingTabId(null);
    setEditingTabName("");
  };

  const sidebarItems = [
    { icon: <FaHome />, path: "/", label: "Trang chủ" },
    { icon: <FaShoppingCart />, path: "/pos", label: "Bán hàng" },
    { icon: <FaBoxOpen />, path: "/pos/orderSearch", label: "Tra cứu đơn hàng" },
    { icon: <FaFileInvoiceDollar />, path: "/pos/cashBook", label: "Sổ quỹ" },
    { icon: <FaCog />, path: "/pos/setting", label: "Cài đặt" }
  ];

  return (
    <div className="pos-wrapper">
      {isLocked && <div className="pos-lock-overlay"><form onSubmit={unlock}><h2>Màn hình đã khóa</h2><p>Nhập PIN để tiếp tục</p><input autoFocus type="password" inputMode="numeric" value={unlockPin} onChange={(event) => setUnlockPin(event.target.value.replace(/\D/g, ""))} /><button type="submit">Mở khóa</button>{unlockError && <span>{unlockError}</span>}</form></div>}

      <nav className="pos-sidebar">
        {sidebarItems.map((item, index) => (
          <NavLink
            key={index}
            to={item.path}
            end={item.path === "/pos"}
            className={({ isActive }) =>
              isActive ? "pos-sidebar-item active" : "pos-sidebar-item"
            }
          >
            {item.icon}
            <span className="sidebar-tooltip">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="pos-main">

        <header className="pos-header">
          {isPosPage && (
            <>
              <input
                type="text"
                className="pos-search-box"
                placeholder="Nhập tên sản phẩm"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <div className="pos-tabs-wrapper">
                <div className="pos-tabs-list">
                  {tabs.map((tab) => (
                    <div
                      key={tab.id}
                      className={`pos-tab-item ${activeTab === tab.id ? 'pos-active' : ''} ${tab.completed ? 'pos-tab-completed' : ''}`}
                      title={tab.completed ? "Đơn hàng đã hoàn tất" : ""}
                      onClick={() => setActiveTab(tab.id)}
                      onDoubleClick={() => startEditingTab(tab)}
                    >
                      {editingTabId === tab.id ? (
                        <input
                          className="pos-tab-name-input"
                          value={editingTabName}
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setEditingTabName(e.target.value)}
                          onBlur={saveTabName}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveTabName();
                            if (e.key === "Escape") {
                              setEditingTabId(null);
                              setEditingTabName("");
                            }
                          }}
                        />
                      ) : (
                        <span>{tab.name}{tab.completed ? " ✓" : ""}</span>
                      )}
                      <span
                        className="pos-tab-close"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveTab(tab.id);
                        }}
                      >
                        ×
                      </span>
                    </div>
                  ))}
                </div>

                <button 
                  className="pos-add-tab-btn"
                  onClick={handleAddTab}
                >
                  +
                </button>
              </div>
            </>
          )}

          {!isPosPage &&
            <h3 className='pos-layout-label'>
              {sidebarItems.find(item => item.path === location.pathname)?.label}
            </h3>
          }

          <div className="pos-header-user">
            <h4>Cửa hàng chính</h4>
            <img src={userIcon} alt="User" />
          </div>
        </header>

        <div className="pos-content-area">
          <Outlet context={{tabs, activeTab, setActiveTab, setTabs, search}}/>
        </div>

      </div>
    </div>
  );
}

export default PosLayout;