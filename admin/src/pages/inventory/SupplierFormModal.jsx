import { useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import { errMsg } from "./inventoryUtils";

const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RX = /^[0-9+().\-\s]{8,20}$/;

// supplier = null -> thêm mới | có giá trị -> sửa
export default function SupplierFormModal({ supplier, onClose, onSaved }) {
  const isEdit = !!supplier;

  const [form, setForm] = useState({
    name: supplier?.name || "",
    contactName: supplier?.contactName || "",
    phone: supplier?.phone || "",
    email: supplier?.email || "",
    taxCode: supplier?.taxCode || "",
    address: supplier?.address || "",
    note: supplier?.note || "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const er = {};
    if (!form.name.trim()) er.name = "Vui lòng nhập tên nhà cung cấp";
    if (form.phone.trim() && !PHONE_RX.test(form.phone.trim())) er.phone = "Số điện thoại không hợp lệ";
    if (form.email.trim() && !EMAIL_RX.test(form.email.trim())) er.email = "Email không hợp lệ";
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving || !validate()) return;

    try {
      setSaving(true);
      const res = isEdit
        ? await api.put(`/suppliers/${supplier._id}`, form)
        : await api.post("/suppliers", form);
      toast.success(res.data.message);
      onSaved(res.data.data);
    } catch (error) {
      toast.error(errMsg(error, "Không thể lưu nhà cung cấp"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? `Sửa nhà cung cấp ${supplier.code}` : "Thêm nhà cung cấp"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="inv-btn ghost" onClick={onClose}>Hủy</button>
          <button form="inv-supplier-form" className="inv-btn primary" disabled={saving}>
            {saving ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Thêm nhà cung cấp"}
          </button>
        </>
      }
    >
      <form id="inv-supplier-form" className="inv-form" onSubmit={submit} noValidate>
        <label className="inv-field full">
          <span>Tên nhà cung cấp *</span>
          <input value={form.name} onChange={set("name")} placeholder="VD: Công ty Thực phẩm Sạch Việt" autoFocus />
          {errors.name && <em>{errors.name}</em>}
        </label>

        <label className="inv-field">
          <span>Người liên hệ</span>
          <input value={form.contactName} onChange={set("contactName")} />
        </label>

        <label className="inv-field">
          <span>Số điện thoại</span>
          <input value={form.phone} onChange={set("phone")} inputMode="tel" />
          {errors.phone && <em>{errors.phone}</em>}
        </label>

        <label className="inv-field">
          <span>Email</span>
          <input value={form.email} onChange={set("email")} inputMode="email" />
          {errors.email && <em>{errors.email}</em>}
        </label>

        <label className="inv-field">
          <span>Mã số thuế</span>
          <input value={form.taxCode} onChange={set("taxCode")} />
        </label>

        <label className="inv-field full">
          <span>Địa chỉ</span>
          <input value={form.address} onChange={set("address")} />
        </label>

        <label className="inv-field full">
          <span>Ghi chú</span>
          <textarea rows={2} value={form.note} onChange={set("note")} placeholder="Điều khoản thanh toán, lịch giao hàng..." />
        </label>
      </form>
    </Modal>
  );
}
