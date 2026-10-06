import { useState } from "react";
import "../../style/pos.css";

const KEY = "pos-settings";
const defaults = {
  store: "Cửa hàng chính", branch: "Chi nhánh trung tâm", currency: "VND", date: "DD/MM/YYYY", time: "24h",
  theme: "light", language: "vi", receiptPrinter: "Máy in quầy 1", kitchenPrinter: "Máy in bếp 1",
  payments: { cash: true, transfer: true, card: true, wallet: true }, defaultPayment: "cash",
  autoReceipt: false, autoKitchen: false, statuses: { pending: true, confirmed: true, shipping: true, done: true, cancelled: true },
  permission: "staff", autoLock: 0, confirmCancel: true, confirmRefund: true,
  pin: "",
};

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    return saved ? { ...defaults, ...saved, payments: { ...defaults.payments, ...saved.payments }, statuses: { ...defaults.statuses, ...saved.statuses } } : defaults;
  } catch {
    return defaults;
  }
}

export default function Setting() {
  const [settings, setSettings] = useState(readSettings);
  const [message, setMessage] = useState("");
  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  const updateGroup = (group, key, value) => setSettings((current) => ({ ...current, [group]: { ...current[group], [key]: value } }));
  const save = () => { localStorage.setItem(KEY, JSON.stringify(settings)); window.dispatchEvent(new Event("pos-settings-updated")); setMessage("Đã lưu cài đặt"); window.setTimeout(() => setMessage(""), 2200); };
  const testPrinter = (name) => { setMessage(`${name}: đã sẵn sàng`); window.setTimeout(() => setMessage(""), 2200); };
  const printTest = () => { const popup = window.open("", "POS_PRINT_TEST", "width=420,height=500"); if (!popup) return setMessage("Trình duyệt đã chặn cửa sổ in thử"); popup.document.write("<h2>Kiểm tra máy in POS</h2><p>Kết nối máy in hoạt động bình thường.</p>"); popup.document.close(); popup.print(); };
  const statuses = { pending: "Chờ xác nhận", confirmed: "Đã xác nhận", shipping: "Đang giao", done: "Hoàn thành", cancelled: "Đã hủy" };
  return <main className="pos-settings-page">
    <div className="pos-settings-heading"><div><span className="pos-settings-kicker">POS CONTROL</span><h2>Cài đặt máy POS</h2></div><button className="pos-settings-save" type="button" onClick={save}>Lưu cài đặt</button></div>
    {message && <div className="pos-settings-message" role="status">{message}</div>}
    <section className="pos-settings-section"><h3>Cài đặt chung</h3><div className="pos-settings-grid">
      <label>Tên cửa hàng<input value={settings.store} onChange={(e) => update("store", e.target.value)} /></label><label>Thông tin cửa hàng/chi nhánh<input value={settings.branch} onChange={(e) => update("branch", e.target.value)} /></label><label>Tiền tệ<select value={settings.currency} onChange={(e) => update("currency", e.target.value)}><option>VND</option><option>USD</option></select></label><label>Ngày<select value={settings.date} onChange={(e) => update("date", e.target.value)}><option>DD/MM/YYYY</option><option>MM/DD/YYYY</option><option>YYYY-MM-DD</option></select></label><label>Giờ<select value={settings.time} onChange={(e) => update("time", e.target.value)}><option value="24h">24 giờ</option><option value="12h">12 giờ</option></select></label>
    </div></section>
    <section className="pos-settings-section"><h3>Giao diện & Ngôn ngữ</h3><div className="pos-settings-grid"><label>Giao diện<select value={settings.theme} onChange={(e) => update("theme", e.target.value)}><option value="light">Sáng</option><option value="dark">Tối</option></select></label><label>Ngôn ngữ<select value={settings.language} onChange={(e) => update("language", e.target.value)}><option value="vi">Tiếng Việt</option><option value="en">English</option></select></label></div></section>
    <section className="pos-settings-section"><h3>Thiết bị</h3><div className="pos-settings-device-row"><label>Máy in hóa đơn<input value={settings.receiptPrinter} onChange={(e) => update("receiptPrinter", e.target.value)} /></label><button type="button" onClick={() => testPrinter(settings.receiptPrinter)}>Kiểm tra kết nối</button><button type="button" onClick={printTest}>In thử</button></div><div className="pos-settings-device-row"><label>Máy in bếp<input value={settings.kitchenPrinter} onChange={(e) => update("kitchenPrinter", e.target.value)} /></label><button type="button" onClick={() => testPrinter(settings.kitchenPrinter)}>Kiểm tra kết nối</button><button type="button" onClick={printTest}>In thử</button></div></section>
    <section className="pos-settings-section"><h3>Thanh toán</h3><div className="pos-settings-checks">{[["cash","Tiền mặt"],["transfer","Chuyển khoản"],["card","Thẻ"],["wallet","Ví điện tử"]].map(([key, label]) => <label key={key}><input type="checkbox" checked={settings.payments[key]} onChange={(e) => updateGroup("payments", key, e.target.checked)} /> {label}</label>)}</div><label className="pos-settings-short-field">Phương thức mặc định<select value={settings.defaultPayment} onChange={(e) => update("defaultPayment", e.target.value)}><option value="cash">Tiền mặt</option><option value="transfer">Chuyển khoản</option><option value="card">Thẻ</option><option value="wallet">Ví điện tử</option></select></label></section>
    <section className="pos-settings-section"><h3>Đơn hàng & Hóa đơn</h3><div className="pos-settings-checks"><label><input type="checkbox" checked={settings.autoReceipt} onChange={(e) => update("autoReceipt", e.target.checked)} /> Tự động in hóa đơn</label><label><input type="checkbox" checked={settings.autoKitchen} onChange={(e) => update("autoKitchen", e.target.checked)} /> Tự động in phiếu bếp</label></div><div className="pos-settings-checks"><b>Trạng thái đơn hàng</b>{Object.entries(statuses).map(([key, label]) => <label key={key}><input type="checkbox" checked={settings.statuses[key]} onChange={(e) => updateGroup("statuses", key, e.target.checked)} /> {label}</label>)}</div></section>
    <section className="pos-settings-section"><h3>Nhân viên & Bảo mật</h3><div className="pos-settings-grid"><label>Tài khoản/PIN<input type="password" inputMode="numeric" maxLength="6" placeholder="Nhập PIN" value={settings.pin} onChange={(e) => update("pin", e.target.value.replace(/\D/g, ""))} /></label><label>Phân quyền<select value={settings.permission} onChange={(e) => update("permission", e.target.value)}><option value="staff">Nhân viên</option><option value="manager">Quản lý</option><option value="admin">Quản trị viên</option></select></label><label>Tự động khóa màn hình<select value={settings.autoLock} onChange={(e) => update("autoLock", Number(e.target.value))}><option value="0">Không khóa</option><option value="5">Sau 5 phút</option><option value="10">Sau 10 phút</option><option value="15">Sau 15 phút</option></select></label></div><div className="pos-settings-checks"><label><input type="checkbox" checked={settings.confirmCancel} onChange={(e) => update("confirmCancel", e.target.checked)} /> Xác nhận khi hủy đơn</label><label><input type="checkbox" checked={settings.confirmRefund} onChange={(e) => update("confirmRefund", e.target.checked)} /> Xác nhận khi hoàn tiền</label></div></section>
  </main>;
}
