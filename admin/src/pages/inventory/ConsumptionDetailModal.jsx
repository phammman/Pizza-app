import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import ConsumptionStatusBadge from "./ConsumptionStatusBadge";
import {
  ORDER_STATUS_LABEL, ORDER_TYPE_LABEL, TYPE_LABEL, errMsg, fmtDateTime, fmtMoney, fmtQty, fmtQtyPrecise, sizeLabel,
} from "./inventoryUtils";

import "../../style/inventory.css";

const CONSUME_STATUSES = ["confirmed", "shipping", "done"];

// Chi tiết tiêu hao nguyên liệu của 1 đơn hàng (dùng ở tab Tiêu hao và trang Chi tiết đơn)
export default function ConsumptionDetailModal({ orderId, canOperate, onClose, onChanged, hideOrderLink }) {
  const [data, setData] = useState(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/consumptions/order/${orderId}`)
      .then((res) => !cancelled && setData(res.data.data))
      .catch((e) => {
        if (cancelled) return;
        toast.error(errMsg(e, "Không tải được dữ liệu tiêu hao"));
        onClose();
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, reload, onClose]);

  const retry = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await api.post(`/consumptions/order/${orderId}/retry`);
      toast.success(res.data.message);
    } catch (e) {
      toast.error(errMsg(e, "Không thể trừ nguyên liệu"));
    } finally {
      setBusy(false);
      setReload((n) => n + 1);
      onChanged?.();
    }
  }, [busy, orderId, onChanged]);

  const order = data?.order;
  const c = data?.consumption;
  const preview = data?.preview;

  const shortages = c?.status === "insufficient" ? c.shortages : preview?.lines.filter((l) => !l.enough).map((l) => ({
    ingredientName: l.ingredientName, unit: l.unit, needed: l.quantity, available: l.available,
  })) || [];

  const missing = c?.missingRecipes?.length ? c.missingRecipes : preview?.missingRecipes || [];

  // dòng hiển thị: đã trừ -> số liệu thực tế; chưa trừ -> dự kiến theo định mức hiện tại
  const showActual = c && ["deducted", "reverted", "reverting"].includes(c.status);
  const lines = showActual ? c.lines : preview?.lines || [];

  const canRetry =
    canOperate && order && CONSUME_STATUSES.includes(order.status) && (!c || ["insufficient", "processing"].includes(c.status));

  return (
    <Modal
      xwide
      title={order ? `Nguyên liệu tiêu hao · Đơn #${order.code}` : "Nguyên liệu tiêu hao"}
      onClose={onClose}
      footer={
        order && (
          <>
            {!hideOrderLink && (
              <Link className="inv-btn ghost" to={`/admin/orders/${order._id}`} onClick={onClose}>Xem đơn hàng</Link>
            )}
            {canRetry && (
              <button className="inv-btn primary" disabled={busy} onClick={retry}>
                {busy ? "Đang xử lý..." : "Trừ nguyên liệu lại"}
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
          <div className="inv-detail-hero">
            <div>
              <span className="inv-muted">
                {order.customerName} · <span className={`inv-badge ot-${order.type}`}>{ORDER_TYPE_LABEL[order.type]}</span> · Đơn {ORDER_STATUS_LABEL[order.status] || order.status}
              </span>
              <div className="inv-detail-qty">
                {showActual ? fmtMoney(c.totalValue) : fmtMoney(lines.reduce((s, l) => s + (l.value || 0), 0))}
                <small> giá trị nguyên liệu{showActual ? "" : " (dự kiến)"}</small>
              </div>
              <span className="inv-muted">
                {order.items.map((i) => `${i.name}${i.size ? ` ${i.size}` : ""} ×${i.quantity}`).join(", ")}
              </span>
            </div>
            <ConsumptionStatusBadge status={c?.status} />
          </div>

          {c?.status === "reverted" && (
            <p className="inv-note">
              Đã hoàn nguyên liệu về kho lúc {fmtDateTime(c.revertedAt)} bởi {c.revertedByName || "—"}
              {c.revertReason ? ` — ${c.revertReason}` : ""}.
            </p>
          )}

          {shortages.length > 0 && (
            <div className="inv-alertbox bad">
              <b>Không đủ nguyên liệu</b>
              <ul>
                {shortages.map((s) => (
                  <li key={s.ingredientName}>
                    {s.ingredientName}: cần {fmtQty(s.needed)} {s.unit}, còn {fmtQty(s.available)} {s.unit}
                  </li>
                ))}
              </ul>
              <small>
                {CONSUME_STATUSES.includes(order.status)
                  ? "Nhập thêm hàng (tab Phiếu nhập) rồi bấm “Trừ nguyên liệu lại”."
                  : "Nhập thêm hàng (tab Phiếu nhập) trước khi xác nhận đơn, nếu không đơn sẽ không xác nhận được."}
              </small>
            </div>
          )}

          {missing.length > 0 && (
            <div className="inv-alertbox warn">
              <b>Chưa có định mức</b> — các món sau không bị trừ nguyên liệu:
              <ul>
                {missing.map((m, i) => (
                  <li key={i}>{m.productName} ({sizeLabel(m.size)}) × {m.quantity}</li>
                ))}
              </ul>
              <small>Thiết lập tại tab “Định mức”, sau đó bấm “Trừ nguyên liệu lại” nếu cần.</small>
            </div>
          )}

          {data.previewError && <div className="inv-alertbox warn"><b>Lỗi định mức:</b> {data.previewError}</div>}

          <h4 className="inv-subtitle">{showActual ? "Nguyên liệu đã sử dụng" : "Nguyên liệu cần dùng (theo định mức hiện tại)"}</h4>

          {lines.length === 0 ? (
            <p className="inv-muted">Đơn này không có nguyên liệu nào cần trừ.</p>
          ) : (
            <div className="inv-table-wrap flat">
              <table className="inv-table compact">
                <thead>
                  <tr>
                    <th>Nguyên liệu</th>
                    <th className="num">Cần dùng</th>
                    <th className="num">{showActual ? "Tồn trước → sau" : "Tồn hiện tại"}</th>
                    <th className="num">Giá trị</th>
                    <th>Chi tiết theo món</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={String(l.ingredient)}>
                      <td>
                        <div className="inv-name">
                          <b>{l.ingredientName}</b>
                          <small>{l.ingredientCode}</small>
                        </div>
                      </td>
                      <td className="num"><b>{fmtQty(l.quantity)} {l.unit}</b></td>
                      <td className="num nowrap">
                        {showActual ? (
                          <>{fmtQty(l.quantityBefore)} → {fmtQty(l.quantityAfter)}</>
                        ) : (
                          <span className={l.enough ? "inv-plus" : "inv-minus"}>{fmtQty(l.available)} {l.unit} · {l.enough ? "đủ" : "thiếu"}</span>
                        )}
                      </td>
                      <td className="num">{l.value ? fmtMoney(l.value) : "—"}</td>
                      <td>
                        <ul className="inv-src">
                          {l.sources.map((s, i) => (
                            <li key={i}>
                              {s.productName}{s.size ? ` ${s.size}` : ""} × {s.orderQuantity}
                              <span> → {fmtQtyPrecise(s.quantity)} {l.unit}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.transactions.length > 0 && (
            <>
              <h4 className="inv-subtitle">Lịch sử giao dịch kho của đơn</h4>
              <div className="inv-table-wrap flat">
                <table className="inv-table compact">
                  <thead>
                    <tr><th>Thời gian</th><th>Loại</th><th>Nguyên liệu</th><th className="num">Thay đổi</th><th>Lý do</th><th>Người thực hiện</th></tr>
                  </thead>
                  <tbody>
                    {data.transactions.map((t) => (
                      <tr key={t._id}>
                        <td className="nowrap">{fmtDateTime(t.createdAt)}</td>
                        <td><span className={`inv-badge ${t.type}`}>{TYPE_LABEL[t.type]}</span></td>
                        <td>{t.ingredientName}</td>
                        <td className={`num ${t.change > 0 ? "inv-plus" : "inv-minus"}`}>{t.change > 0 ? "+" : ""}{fmtQty(t.change)} {t.unit}</td>
                        <td>{t.reason}</td>
                        <td>{t.createdByName || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </Modal>
  );
}
