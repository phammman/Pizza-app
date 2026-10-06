import { useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import { CATEGORY_LABEL, UNITS, errMsg, fmtQty } from "./inventoryUtils";

// ingredient = null -> thêm mới | có giá trị -> sửa
export default function IngredientFormModal({ ingredient, onClose, onSaved }) {
  const isEdit = !!ingredient;

  const [form, setForm] = useState({
    name: ingredient?.name || "",
    category: ingredient?.category || "dough",
    unit: ingredient?.unit || "kg",
    quantity: "",
    minStock: ingredient?.minStock ?? "",
    importPrice: ingredient?.importPrice ?? "",
    supplier: ingredient?.supplier || "",
    note: ingredient?.note || "",
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const er = {};
    if (!form.name.trim()) er.name = "Vui lòng nhập tên nguyên liệu";
    ["quantity", "minStock", "importPrice"].forEach((k) => {
      if (form[k] !== "" && (isNaN(Number(form[k])) || Number(form[k]) < 0)) {
        er[k] = "Phải là số không âm";
      }
    });
    setErrors(er);
    return Object.keys(er).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      category: form.category,
      unit: form.unit,
      minStock: form.minStock === "" ? 0 : Number(form.minStock),
      importPrice: form.importPrice === "" ? 0 : Number(form.importPrice),
      supplier: form.supplier.trim(),
      note: form.note.trim(),
    };
    if (!isEdit) payload.quantity = form.quantity === "" ? 0 : Number(form.quantity);

    try {
      setSaving(true);
      const res = isEdit
        ? await api.put(`/inventory/ingredients/${ingredient._id}`, payload)
        : await api.post("/inventory/ingredients", payload);
      toast.success(res.data.message);
      onSaved(res.data.data);
    } catch (error) {
      toast.error(errMsg(error, "Không thể lưu nguyên liệu"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={isEdit ? `Sửa nguyên liệu ${ingredient.code}` : "Thêm nguyên liệu"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="inv-btn ghost" onClick={onClose}>
            Hủy
          </button>
          <button form="inv-ingredient-form" className="inv-btn primary" disabled={saving}>
            {saving ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Thêm nguyên liệu"}
          </button>
        </>
      }
    >
      <form id="inv-ingredient-form" className="inv-form" onSubmit={submit} noValidate>
        <label className="inv-field full">
          <span>Tên nguyên liệu *</span>
          <input value={form.name} onChange={set("name")} placeholder="VD: Phô mai Mozzarella" autoFocus />
          {errors.name && <em>{errors.name}</em>}
        </label>

        <label className="inv-field">
          <span>Loại nguyên liệu</span>
          <select value={form.category} onChange={set("category")}>
            {Object.entries(CATEGORY_LABEL).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </label>

        <label className="inv-field">
          <span>Đơn vị tính *</span>
          <select value={form.unit} onChange={set("unit")}>
            {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
          </select>
          {isEdit && Number(ingredient.quantity) > 0 && form.unit !== ingredient.unit && (
            <small className="inv-hint warn">Đổi đơn vị không tự quy đổi số lượng đang tồn.</small>
          )}
        </label>

        {isEdit ? (
          <div className="inv-field">
            <span>Số lượng tồn hiện tại</span>
            <div className="inv-readonly">{fmtQty(ingredient.quantity)} {ingredient.unit}</div>
            <small className="inv-hint">Thay đổi tồn kho bằng Nhập / Xuất / Điều chỉnh.</small>
          </div>
        ) : (
          <label className="inv-field">
            <span>Tồn đầu kỳ</span>
            <input type="number" min="0" step="any" value={form.quantity} onChange={set("quantity")} placeholder="0" />
            {errors.quantity && <em>{errors.quantity}</em>}
          </label>
        )}

        <label className="inv-field">
          <span>Tồn tối thiểu</span>
          <input type="number" min="0" step="any" value={form.minStock} onChange={set("minStock")} placeholder="0" />
          <small className="inv-hint">Cảnh báo “sắp hết” khi tồn ≤ mức này.</small>
          {errors.minStock && <em>{errors.minStock}</em>}
        </label>

        <label className="inv-field">
          <span>Giá nhập / {form.unit} (đ)</span>
          <input type="number" min="0" step="any" value={form.importPrice} onChange={set("importPrice")} placeholder="0" />
          {errors.importPrice && <em>{errors.importPrice}</em>}
        </label>

        <label className="inv-field">
          <span>Nhà cung cấp</span>
          <input value={form.supplier} onChange={set("supplier")} placeholder="Tên nhà cung cấp" />
        </label>

        <label className="inv-field full">
          <span>Ghi chú</span>
          <textarea rows={2} value={form.note} onChange={set("note")} placeholder="Quy cách, cách bảo quản..." />
        </label>
      </form>
    </Modal>
  );
}
