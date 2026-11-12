import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { FaEdit, FaEye, FaKey, FaLock, FaPlus, FaSearch, FaUnlock } from "react-icons/fa";

import api from "../services/api";
import "../style/account.css";
import { confirmAction } from "../services/notifications";

const ROLE_LABELS = { all: "Tất cả", user: "Khách hàng", staff: "Nhân viên", manager: "Quản lý", admin: "Admin" };
const EMPTY_FORM = { name: "", email: "", phone: "", password: "", role: "user" };
const formatDate = (value) => value ? new Date(value).toLocaleString("vi-VN") : "Chưa có";

export default function Account() {
  const [accounts, setAccounts] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [newPassword, setNewPassword] = useState("");

  const fetchAccounts = async () => {
    try {
      const res = await api.get("/accounts");
      setAccounts(res.data.data || []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể tải danh sách tài khoản");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAccounts(); }, []);

  const filteredAccounts = useMemo(() => accounts.filter((account) => {
    const matchesRole = activeTab === "all" || account.role === activeTab;
    const keyword = search.trim().toLowerCase();
    return matchesRole && (!keyword || `${account.name} ${account.email} ${account.phone || ""}`.toLowerCase().includes(keyword));
  }), [accounts, activeTab, search]);

  const openCreate = () => { setForm(EMPTY_FORM); setModal("create"); };
  const openEdit = (account) => {
    setSelected(account);
    setForm({ name: account.name || "", email: account.email || "", phone: account.phone || "", password: "", role: account.role || "user" });
    setModal("edit");
  };

  const saveAccount = async (event) => {
    event.preventDefault();
    try {
      if (modal === "create") {
        await api.post("/accounts", form);
        toast.success("Đã thêm tài khoản");
      } else {
        await api.put(`/accounts/${selected._id}`, { name: form.name, email: form.email, phone: form.phone, role: form.role });
        toast.success("Đã cập nhật tài khoản");
      }
      setModal(null);
      fetchAccounts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể lưu tài khoản");
    }
  };

  const toggleStatus = async (account) => {
    if (!(await confirmAction({
      title: `${account.isActive ? "Khóa" : "Mở khóa"} tài khoản?`,
      message: `Bạn có chắc muốn ${account.isActive ? "khóa" : "mở khóa"} tài khoản ${account.email}?`,
      confirmText: account.isActive ? "Khóa tài khoản" : "Mở khóa",
    }))) return;
    try {
      await api.patch(`/accounts/${account._id}/status`);
      toast.success(account.isActive ? "Đã khóa tài khoản" : "Đã mở khóa tài khoản");
      fetchAccounts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể thay đổi trạng thái");
    }
  };

  const resetPassword = async () => {
    if (newPassword.length < 6) return toast.error("Mật khẩu phải có ít nhất 6 ký tự");
    try {
      await api.put(`/accounts/${selected._id}/password`, { password: newPassword });
      toast.success("Đã đặt lại mật khẩu");
      setNewPassword("");
      setModal(null);
    } catch (error) {
      toast.error(error.response?.data?.message || "Không thể đặt lại mật khẩu");
    }
  };

  return (
    <div className="accounts-page">
      <div className="accounts-header"><div><h2>Quản lý tài khoản</h2><p>{filteredAccounts.length} tài khoản đang hiển thị</p></div><button className="accounts-primary-btn" onClick={openCreate}><FaPlus /> Thêm tài khoản</button></div>
      <div className="accounts-toolbar"><div className="accounts-search"><FaSearch /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm theo tên, email hoặc số điện thoại..." /></div></div>
      <div className="accounts-tabs">{Object.entries(ROLE_LABELS).map(([key, label]) => <button key={key} className={activeTab === key ? "active" : ""} onClick={() => setActiveTab(key)}>{label}</button>)}</div>
      <div className="accounts-table-wrap"><table className="accounts-table"><thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>ĐN gần nhất</th><th>Ngày tạo</th><th>Thao tác</th></tr></thead><tbody>
        {loading ? <tr><td colSpan="6" className="accounts-empty">Đang tải...</td></tr> : filteredAccounts.length === 0 ? <tr><td colSpan="6" className="accounts-empty">Không có tài khoản phù hợp</td></tr> : filteredAccounts.map((account) => <tr key={account._id}>
          <td><div className="account-person"><div className="account-avatar">{account.name?.charAt(0)?.toUpperCase() || "U"}</div><div><strong>{account.name || "Chưa đặt tên"}</strong><span>{account.email}</span></div></div></td>
          <td><span className={`account-role role-${account.role}`}>{ROLE_LABELS[account.role] || account.role}</span></td>
          <td><span className={`account-status ${account.isActive ? "enabled" : "disabled"}`}>{account.isActive ? "Đang hoạt động" : "Đã khóa"}</span></td>
          <td>{formatDate(account.lastLogin)}</td><td>{formatDate(account.createdAt)}</td>
          <td><div className="account-actions"><button title="Chi tiết tài khoản" onClick={() => { setSelected(account); setModal("detail"); }}><FaEye /></button><button title="Chỉnh sửa" onClick={() => openEdit(account)}><FaEdit /></button><button title={account.isActive ? "Khóa tài khoản" : "Mở khóa"} onClick={() => toggleStatus(account)}>{account.isActive ? <FaLock /> : <FaUnlock />}</button><button title="Đặt lại mật khẩu" onClick={() => { setSelected(account); setModal("password"); }}><FaKey /></button></div></td>
        </tr>)}
      </tbody></table></div>

      {modal && <div className="account-modal-overlay" onMouseDown={(event) => event.target === event.currentTarget && setModal(null)}><div className="account-modal">
        {modal === "detail" && selected && <><div className="account-modal-heading"><div><h3>Chi tiết tài khoản</h3><p>{selected.email}</p></div><button onClick={() => setModal(null)}>×</button></div><div className="account-detail-grid"><div><span>Họ tên</span><strong>{selected.name || "Chưa cập nhật"}</strong></div><div><span>Số điện thoại</span><strong>{selected.phone || "Chưa cập nhật"}</strong></div><div><span>Vai trò</span><strong>{ROLE_LABELS[selected.role]}</strong></div><div><span>Trạng thái</span><strong>{selected.isActive ? "Đang hoạt động" : "Đã khóa"}</strong></div></div><h4>Lịch sử hoạt động</h4><div className="activity-list">{selected.activityLog?.length ? [...selected.activityLog].reverse().map((item, index) => <div key={`${item.createdAt}-${index}`}><span>{item.action}</span><small>{formatDate(item.createdAt)}</small></div>) : <p>Chưa có hoạt động được ghi nhận</p>}</div></>}
        {(modal === "create" || modal === "edit") && <><div className="account-modal-heading"><h3>{modal === "create" ? "Thêm tài khoản" : "Chỉnh sửa tài khoản"}</h3><button onClick={() => setModal(null)}>×</button></div><form onSubmit={saveAccount}><label>Họ tên<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label><label>Email<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></label><label>Số điện thoại<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label><label>Vai trò<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}>{Object.entries(ROLE_LABELS).filter(([key]) => key !== "all").map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{modal === "create" && <label>Mật khẩu<input required type="password" minLength="6" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>}<div className="account-modal-actions"><button type="button" onClick={() => setModal(null)}>Hủy</button><button className="accounts-primary-btn" type="submit">Lưu tài khoản</button></div></form></>}
        {modal === "password" && selected && <><div className="account-modal-heading"><div><h3>Đặt lại mật khẩu</h3><p>{selected.email}</p></div><button onClick={() => setModal(null)}>×</button></div><label>Mật khẩu mới<input type="password" minLength="6" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Tối thiểu 6 ký tự" /></label><div className="account-modal-actions"><button onClick={() => setModal(null)}>Hủy</button><button className="accounts-primary-btn" onClick={resetPassword}>Đặt lại</button></div></>}
      </div></div>}
    </div>
  );
}
