import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { FaPlus, FaTrash, FaCopy } from "react-icons/fa";
import api from "../../services/api";
import Modal from "./Modal";
import {
  compatibleUnits, convertQty, errMsg, fmtMoney, fmtQty, fmtQtyPrecise, sizeLabel,
} from "./inventoryUtils";

let seq = 0;
const blankLine = () => ({ key: ++seq, ingredient: "", quantity: "", unit: "" });
const keyOf = (size) => size || "_";

const toLines = (recipe) =>
  recipe
    ? recipe.items.map((it) => ({
        key: ++seq,
        ingredient: String(it.ingredient),
        quantity: String(it.quantity),
        unit: it.unit,
      }))
    : [blankLine()];

// dòng trống hoàn toàn được bỏ qua khi lưu
const isBlank = (l) => !l.ingredient && l.quantity === "";
const signature = (lines) =>
  JSON.stringify(lines.filter((l) => !isBlank(l)).map((l) => [l.ingredient, l.quantity, l.unit]));

export default function RecipeEditorModal({ productId, initialSize, canManage, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [options, setOptions] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [active, setActive] = useState(keyOf(initialSize));
  const [errors, setErrors] = useState({}); // { sizeKey: { lineKey: msg, _: msg } }
  const [saving, setSaving] = useState(false);
  const [copyFrom, setCopyFrom] = useState("");
  const [factor, setFactor] = useState("1");

  const baseline = useRef({}); // chữ ký lúc tải, để biết size nào đã sửa

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.get(`/recipes/product/${productId}`),
      api.get("/inventory/ingredients?active=true&limit=200&sort=name"),
    ])
      .then(([r, i]) => {
        if (cancelled) return;
        const d = r.data.data;
        const init = {};
        d.variants.forEach((v) => {
          init[keyOf(v.size)] = toLines(v.recipe);
          baseline.current[keyOf(v.size)] = signature(init[keyOf(v.size)]);
        });
        setData(d);
        setOptions(i.data.data);
        setDrafts(init);
      })
      .catch((e) => {
        if (cancelled) return;
        toast.error(errMsg(e, "Không tải được định mức"));
        onClose();
      });

    return () => {
      cancelled = true;
    };
  }, [productId, onClose]);

  // bản đồ nguyên liệu: ưu tiên danh sách đang dùng, bổ sung nguyên liệu đã khóa có trong định mức
  const ingMap = useMemo(() => {
    const m = new Map(options.map((o) => [o._id, o]));
    data?.variants.forEach((v) =>
      v.recipe?.items.forEach((it) => {
        const id = String(it.ingredient);
        if (!m.has(id)) {
          m.set(id, {
            _id: id,
            name: it.ingredientName,
            unit: it.ingredientUnit,
            importPrice: 0,
            quantity: it.stock,
            stale: true,
          });
        }
      }),
    );
    return m;
  }, [options, data]);

  const variants = data?.variants || [];
  const lines = drafts[active] || [];
  const variant = variants.find((v) => keyOf(v.size) === active);

  const dirtyKeys = variants
    .map((v) => keyOf(v.size))
    .filter((k) => drafts[k] && signature(drafts[k]) !== baseline.current[k]);

  // ---- chỉnh sửa dòng ----
  const patch = (lineKey, p) => {
    setDrafts((d) => ({ ...d, [active]: d[active].map((l) => (l.key === lineKey ? { ...l, ...p } : l)) }));
    setErrors((er) => {
      if (!er[active]?.[lineKey] && !er[active]?._) return er;
      const cur = { ...er[active] };
      delete cur[lineKey];
      delete cur._;
      return { ...er, [active]: cur };
    });
  };

  // ưu tiên đơn vị nhỏ (g, ml) cho định mức vì dễ đọc hơn kg / lít
  const defaultUnit = (ing) => (ing.unit === "kg" ? "g" : ing.unit === "lít" ? "ml" : ing.unit);
  const onPick = (lineKey, id) => {
    const ing = ingMap.get(id);
    patch(lineKey, { ingredient: id, unit: ing ? defaultUnit(ing) : "" });
  };

  const addLine = () => setDrafts((d) => ({ ...d, [active]: [...d[active], blankLine()] }));
  const removeLine = (lineKey) =>
    setDrafts((d) => {
      const next = d[active].filter((l) => l.key !== lineKey);
      return { ...d, [active]: next.length ? next : [blankLine()] };
    });

  // ---- giá vốn ----
  const lineCalc = (l) => {
    const ing = ingMap.get(l.ingredient);
    const q = Number(l.quantity);
    if (!ing || !l.unit || !Number.isFinite(q) || q <= 0) return { converted: null, cost: 0, ing };
    const converted = convertQty(q, l.unit, ing.unit);
    return { converted, cost: converted === null ? 0 : Math.round(converted * (ing.importPrice || 0)), ing };
  };

  const totalCost = lines.reduce((s, l) => s + lineCalc(l).cost, 0);
  const price = variant?.price || 0;
  const costPct = price > 0 ? (totalCost / price) * 100 : null;

  // ---- sao chép từ size khác ----
  const copySources = variants
    .map((v) => keyOf(v.size))
    .filter((k) => k !== active && drafts[k]?.some((l) => !isBlank(l)));

  const doCopy = () => {
    const f = Number(factor);
    if (!copyFrom || !Number.isFinite(f) || f <= 0) return toast.error("Chọn size nguồn và hệ số lớn hơn 0");
    const src = drafts[copyFrom].filter((l) => !isBlank(l));
    setDrafts((d) => ({
      ...d,
      [active]: src.map((l) => ({
        key: ++seq,
        ingredient: l.ingredient,
        unit: l.unit,
        quantity: String(Math.round(Number(l.quantity) * f * 1000) / 1000),
      })),
    }));
    setErrors((er) => ({ ...er, [active]: {} }));
    toast.success(`Đã sao chép từ ${sizeLabel(copyFrom === "_" ? null : copyFrom)} × ${f}. Nhớ bấm Lưu.`);
  };

  // ---- kiểm tra + lưu ----
  const validateSize = (k) => {
    const er = {};
    const ls = drafts[k].filter((l) => !isBlank(l));
    const seen = new Set();

    if (ls.length === 0) er._ = "Định mức phải có ít nhất 1 nguyên liệu (hoặc dùng nút Xóa định mức)";

    ls.forEach((l) => {
      const ing = ingMap.get(l.ingredient);
      const q = Number(l.quantity);
      if (!l.ingredient) er[l.key] = "Chọn nguyên liệu";
      else if (ing?.stale) er[l.key] = "Nguyên liệu đã ngừng sử dụng";
      else if (seen.has(l.ingredient)) er[l.key] = "Nguyên liệu bị trùng";
      else if (l.quantity === "" || !Number.isFinite(q) || q <= 0) er[l.key] = "Số lượng phải > 0";
      else {
        const c = convertQty(q, l.unit, ing.unit);
        if (c === null) er[l.key] = "Đơn vị không phù hợp";
        else if (c < 0.001) er[l.key] = `Quá nhỏ so với đơn vị kho (${ing.unit}, tối thiểu 0,001)`;
      }
      if (l.ingredient) seen.add(l.ingredient);
    });

    return er;
  };

  const save = async () => {
    if (saving || !canManage) return;

    const bad = {};
    for (const k of dirtyKeys) {
      const er = validateSize(k);
      if (Object.keys(er).length) bad[k] = er;
    }
    if (Object.keys(bad).length) {
      setErrors(bad);
      setActive(Object.keys(bad)[0]);
      return toast.error("Vui lòng kiểm tra lại các dòng được đánh dấu");
    }

    setSaving(true);
    try {
      for (const k of dirtyKeys) {
        await api.put(`/recipes/product/${productId}`, {
          size: k === "_" ? null : k,
          items: drafts[k]
            .filter((l) => !isBlank(l))
            .map((l) => ({ ingredient: l.ingredient, quantity: Number(l.quantity), unit: l.unit })),
        });
      }
      toast.success("Đã lưu định mức");
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Không thể lưu định mức"));
    } finally {
      setSaving(false);
    }
  };

  const removeRecipe = async () => {
    const r = await Swal.fire({
      title: `Xóa định mức ${sizeLabel(variant.size)}?`,
      text: "Sản phẩm này sẽ không còn bị trừ nguyên liệu khi bán. Lịch sử tiêu hao đã ghi không bị ảnh hưởng.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#e53935",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Xóa định mức",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });
    if (!r.isConfirmed) return;

    try {
      await api.delete(`/recipes/product/${productId}${variant.size ? `?size=${variant.size}` : ""}`);
      toast.success("Đã xóa định mức");
      onChanged();
    } catch (e) {
      toast.error(errMsg(e, "Không thể xóa định mức"));
    }
  };

  const activeErr = errors[active] || {};

  return (
    <Modal
      xwide
      title={data ? `Định mức: ${data.product.name}` : "Định mức nguyên liệu"}
      onClose={onClose}
      footer={
        data && (
          <>
            <span className="inv-foot-note">
              {dirtyKeys.length > 0 ? `${dirtyKeys.length} size có thay đổi chưa lưu` : "Không có thay đổi"}
            </span>
            <button className="inv-btn ghost" onClick={onClose}>Đóng</button>
            {canManage && (
              <button className="inv-btn primary" disabled={saving || dirtyKeys.length === 0} onClick={save}>
                {saving ? "Đang lưu..." : "Lưu định mức"}
              </button>
            )}
          </>
        )
      }
    >
      {!data ? (
        <p className="inv-muted">Đang tải...</p>
      ) : (
        <>
          <div className="inv-segment" role="tablist">
            {variants.map((v) => {
              const k = keyOf(v.size);
              return (
                <button key={k} role="tab" aria-selected={active === k} className={active === k ? "active import" : ""} onClick={() => setActive(k)}>
                  {sizeLabel(v.size)}
                  {dirtyKeys.includes(k) ? <i className="inv-dot dirty" title="Chưa lưu" /> : v.recipe ? <i className="inv-dot ok" title="Đã có định mức" /> : <i className="inv-dot" title="Chưa có định mức" />}
                </button>
              );
            })}
          </div>

          {!canManage && <p className="inv-hint">Bạn chỉ có quyền xem định mức. Liên hệ quản lý để chỉnh sửa.</p>}

          <p className="inv-hint inv-recipe-help">
            Nhập lượng nguyên liệu cho <b>1 {data.product.name}{variant?.size ? ` size ${variant.size}` : ""}</b>. Có thể nhập theo g / ml, hệ thống tự quy đổi sang đơn vị kho.
          </p>

          {activeErr._ && <p className="inv-error-line">{activeErr._}</p>}

          <div className="inv-table-wrap flat">
            <table className="inv-table compact inv-lines">
              <thead>
                <tr>
                  <th style={{ minWidth: 220 }}>Nguyên liệu</th>
                  <th style={{ width: 110 }}>Số lượng</th>
                  <th style={{ width: 90 }}>Đơn vị</th>
                  <th>Quy đổi / tồn kho</th>
                  <th className="num" style={{ width: 110 }}>Giá vốn</th>
                  {canManage && <th style={{ width: 44 }} />}
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const { converted, cost, ing } = lineCalc(l);
                  const err = activeErr[l.key];
                  return (
                    <tr key={l.key}>
                      <td>
                        <select disabled={!canManage} value={l.ingredient} onChange={(e) => onPick(l.key, e.target.value)} className={err ? "invalid" : ""}>
                          <option value="">— Chọn nguyên liệu —</option>
                          {[...ingMap.values()].map((o) => (
                            <option key={o._id} value={o._id}>{o.name}{o.stale ? " (đã khóa)" : ""}</option>
                          ))}
                        </select>
                        {err && <em>{err}</em>}
                      </td>
                      <td>
                        <input disabled={!canManage} type="number" min="0" step="any" value={l.quantity} onChange={(e) => patch(l.key, { quantity: e.target.value })} className={err ? "invalid" : ""} />
                      </td>
                      <td>
                        <select disabled={!canManage || !ing} value={l.unit} onChange={(e) => patch(l.key, { unit: e.target.value })}>
                          {ing ? compatibleUnits(ing.unit).map((u) => <option key={u} value={u}>{u}</option>) : <option value="">—</option>}
                        </select>
                      </td>
                      <td className="inv-conv">
                        {ing && converted !== null && l.unit !== ing.unit && <span>= {fmtQtyPrecise(converted)} {ing.unit}</span>}
                        {ing && (
                          <small className={ing.quantity <= 0 ? "bad" : ""}>
                            Tồn kho: {fmtQty(ing.quantity)} {ing.unit}
                          </small>
                        )}
                      </td>
                      <td className="num">{cost ? fmtMoney(cost) : "—"}</td>
                      {canManage && (
                        <td>
                          <button type="button" className="inv-act red" title="Xóa dòng" onClick={() => removeLine(l.key)}><FaTrash /></button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {canManage && (
            <div className="inv-recipe-tools">
              <button className="inv-btn ghost sm" onClick={addLine}><FaPlus /> Thêm nguyên liệu</button>

              {copySources.length > 0 && (
                <div className="inv-copy">
                  <FaCopy />
                  <span>Sao chép từ</span>
                  <select value={copyFrom} onChange={(e) => setCopyFrom(e.target.value)}>
                    <option value="">— size —</option>
                    {copySources.map((k) => <option key={k} value={k}>{sizeLabel(k === "_" ? null : k)}</option>)}
                  </select>
                  <span>×</span>
                  <input type="number" min="0" step="any" value={factor} onChange={(e) => setFactor(e.target.value)} aria-label="Hệ số nhân" />
                  <button className="inv-btn ghost sm" onClick={doCopy}>Áp dụng</button>
                </div>
              )}

              {variant?.recipe && (
                <button className="inv-btn soft-red sm" onClick={removeRecipe}>Xóa định mức {sizeLabel(variant.size)}</button>
              )}
            </div>
          )}

          <div className="inv-costbar">
            <div>
              <span>Giá vốn nguyên liệu / 1 sản phẩm</span>
              <b>{fmtMoney(totalCost)}</b>
            </div>
            <div>
              <span>Giá bán niêm yết</span>
              <b>{fmtMoney(price)}</b>
            </div>
            <div>
              <span>Giá vốn / giá bán</span>
              <b className={costPct !== null && costPct > 60 ? "bad" : ""}>{costPct === null ? "—" : `${costPct.toFixed(1)}%`}</b>
            </div>
          </div>
        </>
      )}
    </Modal>
  );
}
