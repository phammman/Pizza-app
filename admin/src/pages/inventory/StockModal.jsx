import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import { REASONS, TYPE_LABEL, errMsg, fmtMoney, fmtQty } from "./inventoryUtils";

// Nhập kho / Xuất kho / Điều chỉnh tồn
// ingredient = null -> cho chọn nguyên liệu trong modal
export default function StockModal({ ingredient, initialType = "import", canAdjust, onClose, onDone }) {
  const [type, setType] = useState(initialType);
  const [options, setOptions] = useState([]);
  const [ingId, setIngId] = useState(ingredient?._id || "");
  const [current, setCurrent] = useState(ingredient || null);

  const [qty, setQty] = useState("");
  const [price, setPrice] = useState(ingredient?.importPrice ?? "");
  const [supplier, setSupplier] = useState(ingredient?.supplier || "");
  const [reason, setReason] = useState(REASONS[initialType][0]);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  // nạp danh sách nguyên liệu đang dùng khi mở từ nút chung
  useEffect(() => {
    if (ingredient) return;
    api
      .get("/inventory/ingredients?active=true&limit=200&sort=name")
      .then((res) => setOptions(res.data.data))
      .catch((e) => toast.error(errMsg(e, "Không tải được danh sách nguyên liệu")));
  }, [ingredient]);

  const pick = (id) => {
    setIngId(id);
    const found = options.find((o) => o._id === id) || null;
    setCurrent(found);
    if (found) {
      setPrice(found.importPrice ?? "");
      setSupplier(found.supplier || "");
    }
  };

  const changeType = (t) => {
    setType(t);
    setReason(REASONS[t][0]);
    setQty("");
  };

  const num = qty === "" ? NaN : Number(qty);
  const stock = Number(current?.quantity || 0);
  const after =
    isNaN(num) || !current
      ? null
      : type === "import" ? stock + num : type === "export" ? stock - num : num;

  let error = "";
  if (qty !== "" && current) {
    if (isNaN(num) || num < 0) error = "Số lượng không hợp lệ";
    else if (type !== "adjust" && num <= 0) error = "Số lượng phải lớn hơn 0";
    else if (type === "export" && num > stock) error = `Vượt quá tồn kho (còn ${fmtQty(stock)} ${current.unit})`;
    else if (type === "adjust" && num === stock) error = "Trùng với tồn kho hiện tại";
  }

  const submit = async (e) => {
    e.preventDefault();
    if (!current) return toast.error("Vui lòng chọn nguyên liệu");
    if (qty === "" || error) return toast.error(error || "Vui lòng nhập số lượng");
    if (type === "adjust" && !note.trim() && !reason) return toast.error("Vui lòng nhập lý do");

    const payload = { type, reason, note: note.trim() };
    if (type === "adjust") payload.newQuantity = num;
    else payload.quantity = num;
    if (type === "import") {
      if (price !== "") payload.unitPrice = Number(price);
      payload.supplier = supplier.trim();
    }

    try {
      setSaving(true);
      const res = await api.post(`/inventory/ingredients/${current._id}/transactions`, payload);
      toast.success(res.data.message);
      onDone(res.data.data);
    } catch (err) {
      toast.error(errMsg(err, "Không thể thực hiện giao dịch"));
    } finally {
      setSaving(false);
    }
  };

  const types = canAdjust ? ["import", "export", "adjust"] : ["import", "export"];
  const unit = current?.unit || "";

  return (
    <Modal
      title="Giao dịch kho"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="inv-btn ghost" onClick={onClose}>Hủy</button>
          <button form="inv-stock-form" className={`inv-btn ${type === "export" ? "danger" : "primary"}`} disabled={saving || !!error}>
            {saving ? "Đang xử lý..." : `Xác nhận ${TYPE_LABEL[type].toLowerCase()}`}
          </button>
        </>
      }
    >
      <div className="inv-segment" role="tablist">
        {types.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={type === t}
            className={type === t ? `active ${t}` : ""} onClick={() => changeType(t)}>
            {TYPE_LABEL[t]}
          </button>
        ))}
      </div>

      <form id="inv-stock-form" className="inv-form" onSubmit={submit} noValidate>
        {ingredient ? (
          <div className="inv-field full">
            <span>Nguyên liệu</span>
            <div className="inv-readonly strong">{ingredient.name} <small>({ingredient.code})</small></div>
          </div>
        ) : (
          <label className="inv-field full">
            <span>Nguyên liệu *</span>
            <select value={ingId} onChange={(e) => pick(e.target.value)}>
              <option value="">— Chọn nguyên liệu —</option>
              {options.map((o) => (
                <option key={o._id} value={o._id}>{o.name} ({o.code}) · tồn {fmtQty(o.quantity)} {o.unit}</option>
              ))}
            </select>
          </label>
        )}

        {current && (
          <div className="inv-stockline full">
            Tồn hiện tại: <b>{fmtQty(stock)} {unit}</b>
            {after !== null && !error && (
              <> → sau giao dịch: <b className={after <= current.minStock ? "warn" : "ok"}>{fmtQty(after)} {unit}</b></>
            )}
          </div>
        )}

        <label className="inv-field">
          <span>{type === "adjust" ? "Số lượng thực tế sau kiểm kê *" : "Số lượng *"}{unit && ` (${unit})`}</span>
          <input type="number" min="0" step="any" value={qty} onChange={(e) => setQty(e.target.value)} placeholder="0" autoFocus />
          {error && <em>{error}</em>}
        </label>

        {type === "import" && (
          <label className="inv-field">
            <span>Đơn giá nhập{unit && ` / ${unit}`} (đ)</span>
            <input type="number" min="0" step="any" value={price} onChange={(e) => setPrice(e.target.value)} />
            {!isNaN(num) && num > 0 && price !== "" && (
              <small className="inv-hint">Thành tiền: {fmtMoney(num * Number(price))}</small>
            )}
          </label>
        )}

        {type === "import" && (
          <label className="inv-field full">
            <span>Nhà cung cấp</span>
            <input value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </label>
        )}

        <label className="inv-field full">
          <span>Lý do</span>
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            {REASONS[type].map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>

        <label className="inv-field full">
          <span>Ghi chú</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Số hóa đơn, chi tiết thêm..." />
        </label>
      </form>
    </Modal>
  );
}
