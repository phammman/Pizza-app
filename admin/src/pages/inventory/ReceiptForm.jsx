import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { FaArrowLeft, FaPlus, FaTrash } from "react-icons/fa";

import api from "../../services/api";
import { getCurrentUser, canOperateInventory } from "../../untils/auth";
import {
  errMsg, fmtMoney, fmtQty, newRequestId, toInputDate, todayInput,
} from "./inventoryUtils";

import "../../style/inventory.css";

let lineSeq = 0;
const emptyLine = () => ({
  key: ++lineSeq,
  ingredient: "",
  quantity: "",
  unitPrice: "",
  batchNumber: "",
  expiryDate: "",
});

const lineAmount = (l) => {
  const q = Number(l.quantity);
  const p = Number(l.unitPrice);
  return Number.isFinite(q) && Number.isFinite(p) && q > 0 && p >= 0 ? Math.round(q * p) : 0;
};

// Trang lập phiếu nhập: /inventory/receipts/new  và  /inventory/receipts/:id/edit
export default function ReceiptForm() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const user = getCurrentUser();

  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState([]);
  const [ingredients, setIngredients] = useState([]);

  const [supplier, setSupplier] = useState(params.get("supplier") || "");
  const [receiptDate, setReceiptDate] = useState(todayInput());
  const [receivedBy, setReceivedBy] = useState(user?.name || "");
  const [note, setNote] = useState("");
  const [lines, setLines] = useState([emptyLine()]);
  const [code, setCode] = useState("");

  const [errors, setErrors] = useState({ header: {}, lines: {} });
  const [busy, setBusy] = useState(false);

  const busyRef = useRef(false); // chặn bấm đúp trước khi state kịp cập nhật
  const requestId = useRef(newRequestId()); // 1 mã cho mỗi lần mở form -> server chống tạo trùng phiếu

  const back = () => navigate("/inventory?tab=receipts");

  // ===== nạp dữ liệu =====
  useEffect(() => {
    if (!canOperateInventory(user?.role)) {
      toast.error("Bạn không có quyền lập phiếu nhập");
      navigate("/inventory");
      return;
    }

    let cancelled = false;

    Promise.all([
      api.get("/suppliers?active=true&limit=200&sort=name"),
      api.get("/inventory/ingredients?active=true&limit=200&sort=name"),
      isEdit ? api.get(`/stock-receipts/${id}`) : Promise.resolve(null),
    ])
      .then(([s, i, r]) => {
        if (cancelled) return;
        let sups = s.data.data;
        let ings = i.data.data;

        if (r) {
          const rc = r.data.data;
          if (rc.status !== "draft") {
            toast.info("Chỉ sửa được phiếu ở trạng thái nháp");
            back();
            return;
          }
          // NCC / nguyên liệu đã bị khóa vẫn hiện để người dùng thấy và đổi
          if (!sups.some((x) => x._id === rc.supplier)) {
            sups = [...sups, { _id: rc.supplier, name: `${rc.supplierName} (ngừng hợp tác)`, stale: true }];
          }
          rc.items.forEach((it) => {
            if (!ings.some((x) => x._id === it.ingredient)) {
              ings = [...ings, {
                _id: it.ingredient, name: `${it.ingredientName} (ngừng sử dụng)`, unit: it.unit,
                importPrice: it.unitPrice, quantity: 0, stale: true,
              }];
            }
          });

          setCode(rc.code);
          setSupplier(rc.supplier);
          setReceiptDate(toInputDate(rc.receiptDate));
          setReceivedBy(rc.receivedBy);
          setNote(rc.note || "");
          setLines(
            rc.items.map((it) => ({
              key: ++lineSeq,
              ingredient: it.ingredient,
              quantity: String(it.quantity),
              unitPrice: String(it.unitPrice),
              batchNumber: it.batchNumber || "",
              expiryDate: toInputDate(it.expiryDate),
            })),
          );
        }

        setSuppliers(sups);
        setIngredients(ings);
        setLoading(false);
      })
      .catch((e) => {
        if (cancelled) return;
        toast.error(errMsg(e, "Không tải được dữ liệu"));
        back();
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const ingMap = useMemo(() => new Map(ingredients.map((i) => [i._id, i])), [ingredients]);

  const total = useMemo(() => lines.reduce((s, l) => s + lineAmount(l), 0), [lines]);

  // ===== chỉnh sửa dòng =====
  // sửa dòng + xóa lỗi của đúng các trường vừa sửa
  const patchLine = (key, patch) => {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
    setErrors((er) => {
      const le = er.lines[key];
      if (!le) return er;
      const next = { ...le };
      Object.keys(patch).forEach((k) => delete next[k]);
      const lines = { ...er.lines };
      if (Object.keys(next).some((k) => k !== "n")) lines[key] = next;
      else delete lines[key];
      return { ...er, lines };
    });
  };

  // sửa thông tin phiếu + xóa lỗi của trường đó
  const headerSetter = (setter, field) => (value) => {
    setter(value);
    setErrors((er) => (er.header[field] ? { ...er, header: { ...er.header, [field]: undefined } } : er));
  };
  const onSupplier = headerSetter(setSupplier, "supplier");
  const onDate = headerSetter(setReceiptDate, "receiptDate");
  const onReceiver = headerSetter(setReceivedBy, "receivedBy");

  const pickIngredient = (key, ingId) => {
    const ing = ingMap.get(ingId);
    // tự điền đơn giá = giá nhập gần nhất, người dùng vẫn sửa được
    patchLine(key, { ingredient: ingId, unitPrice: ing ? String(ing.importPrice ?? "") : "" });
  };

  const removeLine = (key) =>
    setLines((ls) => (ls.length === 1 ? [emptyLine()] : ls.filter((l) => l.key !== key)));

  // ===== kiểm tra =====
  const validate = () => {
    const header = {};
    const lineErr = {};

    const sup = suppliers.find((s) => s._id === supplier);
    if (!supplier) header.supplier = "Vui lòng chọn nhà cung cấp";
    else if (sup?.stale) header.supplier = "Nhà cung cấp đã ngừng hợp tác, hãy chọn nhà cung cấp khác";

    if (!receiptDate) header.receiptDate = "Vui lòng chọn ngày nhập";
    else if (receiptDate > todayInput()) header.receiptDate = "Ngày nhập không được ở tương lai";

    if (!receivedBy.trim()) header.receivedBy = "Vui lòng nhập người nhập";

    lines.forEach((l, idx) => {
      const e = {};
      const ing = ingMap.get(l.ingredient);
      if (!l.ingredient) e.ingredient = "Chọn nguyên liệu";
      else if (ing?.stale) e.ingredient = "Nguyên liệu đã ngừng sử dụng";

      const q = Number(l.quantity);
      if (l.quantity === "" || !Number.isFinite(q) || q <= 0) e.quantity = "SL > 0";

      const p = Number(l.unitPrice);
      if (l.unitPrice === "" || !Number.isFinite(p) || p < 0) e.unitPrice = "Nhập đơn giá";

      if (l.expiryDate && receiptDate && l.expiryDate < receiptDate) e.expiryDate = "HSD trước ngày nhập";

      if (Object.keys(e).length) lineErr[l.key] = { ...e, n: idx + 1 };
    });

    setErrors({ header, lines: lineErr });

    const bad = Object.keys(header).length + Object.keys(lineErr).length;
    if (bad) toast.error("Vui lòng kiểm tra lại các trường được đánh dấu");
    return bad === 0;
  };

  // ===== lưu =====
  const save = async (confirm) => {
    if (busyRef.current) return;
    if (!validate()) return;

    if (confirm) {
      const r = await Swal.fire({
        title: "Lưu và nhập kho ngay?",
        html: `Tồn kho của <b>${lines.length} dòng nguyên liệu</b> (tổng ${fmtMoney(total)}) sẽ được cộng ngay.<br/>Phiếu đã nhập kho <b>không thể sửa hoặc hủy</b>.`,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#16a34a",
        cancelButtonColor: "#6b7280",
        confirmButtonText: "Lưu & nhập kho",
        cancelButtonText: "Quay lại",
        reverseButtons: true,
      });
      if (!r.isConfirmed) return;
    }

    const payload = {
      supplier,
      receiptDate,
      receivedBy: receivedBy.trim(),
      note: note.trim(),
      items: lines.map((l) => ({
        ingredient: l.ingredient,
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
        batchNumber: l.batchNumber.trim(),
        expiryDate: l.expiryDate || null,
      })),
    };

    busyRef.current = true;
    setBusy(true);
    let draftSaved = false;

    try {
      let res;
      if (isEdit) {
        res = await api.put(`/stock-receipts/${id}`, payload);
        draftSaved = true;
        if (confirm) res = await api.post(`/stock-receipts/${id}/confirm`);
      } else {
        res = await api.post("/stock-receipts", {
          ...payload,
          confirm,
          clientRequestId: requestId.current,
        });
      }
      toast.success(res.data.message);
      back();
    } catch (e) {
      toast.error(errMsg(e, "Không thể lưu phiếu nhập"));
      // phiếu đã được lưu nháp nhưng bước xác nhận lỗi -> quay lại danh sách để xử lý tiếp
      if (draftSaved || e.response?.data?.data?._id) back();
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const hErr = errors.header;

  if (loading) {
    return (
      <div className="inv-container">
        <p className="inv-muted">Đang tải...</p>
      </div>
    );
  }

  return (
    <div className="inv-container inv-form-page">
      <div className="inv-header">
        <div className="inv-title">
          <h2>{isEdit ? `Sửa phiếu nhập ${code}` : "Tạo phiếu nhập kho"}</h2>
          <span>
            {isEdit
              ? "Phiếu nháp chưa ảnh hưởng tồn kho."
              : "Lưu nháp để kiểm tra lại, hoặc xác nhận để cộng ngay vào tồn kho."}
          </span>
        </div>
        <button className="inv-btn ghost" onClick={back}>
          <FaArrowLeft /> Về danh sách
        </button>
      </div>

      <section className="inv-card inv-section">
        <h4>Thông tin phiếu</h4>
        <div className="inv-form inv-form-3">
          <label className="inv-field">
            <span>Nhà cung cấp *</span>
            <select value={supplier} onChange={(e) => onSupplier(e.target.value)} className={hErr.supplier ? "invalid" : ""}>
              <option value="">— Chọn nhà cung cấp —</option>
              {suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
            {hErr.supplier && <em>{hErr.supplier}</em>}
          </label>

          <label className="inv-field">
            <span>Ngày nhập *</span>
            <input type="date" value={receiptDate} max={todayInput()} onChange={(e) => onDate(e.target.value)} className={hErr.receiptDate ? "invalid" : ""} />
            {hErr.receiptDate && <em>{hErr.receiptDate}</em>}
          </label>

          <label className="inv-field">
            <span>Người nhập *</span>
            <input value={receivedBy} onChange={(e) => onReceiver(e.target.value)} placeholder="Người nhận hàng" className={hErr.receivedBy ? "invalid" : ""} />
            {hErr.receivedBy && <em>{hErr.receivedBy}</em>}
          </label>

          <label className="inv-field full">
            <span>Ghi chú</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Số hóa đơn, ghi chú giao hàng..." maxLength={500} />
          </label>
        </div>
      </section>

      <section className="inv-card inv-section">
        <div className="inv-card-head">
          <h4>Danh sách nguyên liệu</h4>
          <button className="inv-btn ghost sm" onClick={() => setLines((ls) => [...ls, emptyLine()])}>
            <FaPlus /> Thêm dòng
          </button>
        </div>

        <div className="inv-table-wrap flat">
          <table className="inv-table compact inv-lines">
            <thead>
              <tr>
                <th>#</th>
                <th style={{ minWidth: 220 }}>Nguyên liệu *</th>
                <th style={{ width: 110 }}>Số lượng *</th>
                <th style={{ width: 60 }}>ĐVT</th>
                <th style={{ width: 130 }}>Đơn giá (đ) *</th>
                <th className="num" style={{ width: 120 }}>Thành tiền</th>
                <th style={{ width: 120 }}>Số lô</th>
                <th style={{ width: 150 }}>Hạn sử dụng</th>
                <th style={{ width: 44 }} />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, idx) => {
                const ing = ingMap.get(l.ingredient);
                const e = errors.lines[l.key] || {};
                return (
                  <tr key={l.key}>
                    <td>{idx + 1}</td>
                    <td>
                      <select value={l.ingredient} onChange={(ev) => pickIngredient(l.key, ev.target.value)} className={e.ingredient ? "invalid" : ""}>
                        <option value="">— Chọn nguyên liệu —</option>
                        {ingredients.map((i) => <option key={i._id} value={i._id}>{i.name}</option>)}
                      </select>
                      {e.ingredient ? <em>{e.ingredient}</em> : ing && !ing.stale && <small className="inv-hint">Tồn hiện tại: {fmtQty(ing.quantity)} {ing.unit}</small>}
                    </td>
                    <td>
                      <input type="number" min="0" step="any" value={l.quantity} onChange={(ev) => patchLine(l.key, { quantity: ev.target.value })} className={e.quantity ? "invalid" : ""} />
                      {e.quantity && <em>{e.quantity}</em>}
                    </td>
                    <td><span className="inv-unit">{ing?.unit || "—"}</span></td>
                    <td>
                      <input type="number" min="0" step="any" value={l.unitPrice} onChange={(ev) => patchLine(l.key, { unitPrice: ev.target.value })} className={e.unitPrice ? "invalid" : ""} />
                      {e.unitPrice && <em>{e.unitPrice}</em>}
                    </td>
                    <td className="num"><b>{fmtMoney(lineAmount(l))}</b></td>
                    <td><input value={l.batchNumber} maxLength={50} onChange={(ev) => patchLine(l.key, { batchNumber: ev.target.value })} placeholder="Nếu có" /></td>
                    <td>
                      <input type="date" value={l.expiryDate} min={receiptDate || undefined} onChange={(ev) => patchLine(l.key, { expiryDate: ev.target.value })} className={e.expiryDate ? "invalid" : ""} />
                      {e.expiryDate && <em>{e.expiryDate}</em>}
                    </td>
                    <td>
                      <button type="button" className="inv-act red" title="Xóa dòng" onClick={() => removeLine(l.key)}><FaTrash /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="inv-hint inv-pad">Đơn vị tính theo nguyên liệu và không quy đổi. Cùng một nguyên liệu có thể nhập nhiều dòng với số lô / hạn sử dụng khác nhau.</p>
      </section>

      <div className="inv-sticky-bar">
        <div className="inv-total">
          <span>Tổng giá trị phiếu ({lines.length} dòng)</span>
          <b>{fmtMoney(total)}</b>
        </div>
        <div className="inv-header-actions">
          <button className="inv-btn ghost" onClick={back} disabled={busy}>Hủy</button>
          <button className="inv-btn ghost" onClick={() => save(false)} disabled={busy}>
            {busy ? "Đang lưu..." : "Lưu nháp"}
          </button>
          <button className="inv-btn primary" onClick={() => save(true)} disabled={busy}>
            {busy ? "Đang xử lý..." : "Lưu & nhập kho"}
          </button>
        </div>
      </div>
    </div>
  );
}
