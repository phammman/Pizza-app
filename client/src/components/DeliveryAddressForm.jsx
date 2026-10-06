import { useState } from "react";
import { FaCheck, FaMapMarkerAlt, FaTimes } from "react-icons/fa";
import AddressLocationPicker from "./AddressLocationPicker";

function getInitialForm(address) {
  let storedUser = {};
  try {
    storedUser = JSON.parse(localStorage.getItem("user") || "null") || {};
  } catch {
    storedUser = {};
  }
  return {
    label: address?.label || "Nhà riêng",
    recipientName: address?.recipientName || storedUser?.name || "",
    phone: address?.phone || storedUser?.phone || "",
    address: address?.address || "",
    details: address?.details || "",
    latitude: address?.latitude ?? null,
    longitude: address?.longitude ?? null,
    isDefault: Boolean(address?.isDefault),
  };
}

export default function DeliveryAddressForm({ initialAddress, saving = false, onCancel, onSave }) {
  const [form, setForm] = useState(() => getInitialForm(initialAddress));
  const [error, setError] = useState("");

  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const hasCoordinates =
      form.latitude !== null && form.latitude !== "" && form.latitude !== undefined &&
      form.longitude !== null && form.longitude !== "" && form.longitude !== undefined &&
      Number.isFinite(Number(form.latitude)) && Number.isFinite(Number(form.longitude)) &&
      Number(form.latitude) >= -90 && Number(form.latitude) <= 90 &&
      Number(form.longitude) >= -180 && Number(form.longitude) <= 180;
    if (!hasCoordinates) {
      setError("Hãy chọn vị trí bằng gợi ý hoặc ghim trên bản đồ.");
      return;
    }
    setError("");
    onSave({ ...form, latitude: Number(form.latitude), longitude: Number(form.longitude) });
  };

  return (
    <div className="delivery-address-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onCancel();
    }}>
      <section className="delivery-address-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-address-title">
        <header className="delivery-address-dialog-header">
          <span><FaMapMarkerAlt aria-hidden="true" /></span>
          <div>
            <h2 id="delivery-address-title">{initialAddress ? "Chỉnh sửa địa chỉ" : "Thêm địa chỉ giao hàng"}</h2>
            <p>Chọn ghim trên bản đồ để xác định đúng vị trí giao hàng.</p>
          </div>
          <button type="button" aria-label="Đóng" onClick={onCancel}><FaTimes /></button>
        </header>

        <form onSubmit={submit} className="delivery-address-form">
          <div className="delivery-address-fields">
            <label>Người nhận<input name="recipientName" value={form.recipientName} onChange={change} required autoComplete="name" /></label>
            <label>Số điện thoại<input name="phone" type="tel" value={form.phone} onChange={change} required autoComplete="tel" /></label>
            <label>Nhãn địa chỉ<input name="label" value={form.label} onChange={change} placeholder="Nhà riêng, Công ty..." /></label>
            <label className="delivery-address-wide">Số nhà, căn hộ, ghi chú giao hàng<textarea name="details" value={form.details} onChange={change} rows={2} placeholder="Ví dụ: Tầng 5, căn 502, gọi khi đến..." /></label>
          </div>

          <AddressLocationPicker
            value={{ address: form.address, latitude: form.latitude, longitude: form.longitude }}
            onChange={(location) => setForm((current) => ({ ...current, ...location }))}
          />

          <label className="delivery-address-default">
            <input type="checkbox" checked={form.isDefault} onChange={(event) => setForm((current) => ({ ...current, isDefault: event.target.checked }))} />
            <span>Đặt làm địa chỉ mặc định</span>
          </label>
          {error && <p className="delivery-address-error" role="alert">{error}</p>}

          <footer className="delivery-address-form-actions">
            <button type="button" className="delivery-address-cancel" onClick={onCancel}>Hủy</button>
            <button type="submit" className="delivery-address-save" disabled={saving}>
              <FaCheck aria-hidden="true" /> {saving ? "Đang lưu..." : "Lưu địa chỉ"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
