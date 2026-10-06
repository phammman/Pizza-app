import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import ReceiptStatusBadge from "./ReceiptStatusBadge";
import { cancelReceiptFlow, confirmReceiptFlow } from "./receiptActions";
import {
  errMsg, expiryInfo, fmtDate, fmtDateTime, fmtMoney, fmtQty,
} from "./inventoryUtils";

export default function ReceiptDetailModal({ id, canOperate, onClose, onChanged }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/stock-receipts/${id}`)
      .then((res) => !cancelled && setData(res.data.data))
      .catch((e) => {
        if (cancelled) return;
        toast.error(errMsg(e, "Không tải được phiếu nhập"));
        onClose();
      });
    return () => {
      cancelled = true;
    };
  }, [id, reload, onClose]);

  const afterAction = (changed) => {
    if (!changed) return;
    setReload((n) => n + 1);
    onChanged();
  };

  const isDraft = data?.status === "draft";
  const isProcessing = data?.status === "processing";

  const info = data && [
    ["Nhà cung cấp", data.supplierName + (data.supplierPhone ? ` · ${data.supplierPhone}` : "")],
    ["Ngày nhập", fmtDate(data.receiptDate)],
    ["Người nhập", data.receivedBy],
    ["Người lập phiếu", `${data.createdByName || "—"} · ${fmtDateTime(data.createdAt)}`],
  ];

  return (
    <Modal
      wide
      title={data ? `Phiếu nhập ${data.code}` : "Chi tiết phiếu nhập"}
      onClose={onClose}
      footer={
        data &&
        canOperate && (
          <>
            {isDraft && (
              <>
                <button className="inv-btn soft-red" onClick={async () => afterAction(await cancelReceiptFlow(data))}>
                  Hủy phiếu
                </button>
                <button className="inv-btn ghost" onClick={() => navigate(`/inventory/receipts/${data._id}/edit`)}>
                  Sửa phiếu
                </button>
              </>
            )}
            {(isDraft || isProcessing) && (
              <button
                className="inv-btn primary"
                onClick={async () => afterAction(await confirmReceiptFlow(data, data.items.length))}
              >
                {isProcessing ? "Xác nhận lại" : "Xác nhận nhập kho"}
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
              <span className="inv-muted">Tổng giá trị phiếu</span>
              <div className="inv-detail-qty">{fmtMoney(data.totalAmount)}</div>
            </div>
            <ReceiptStatusBadge status={data.status} />
          </div>

          {isProcessing && (
            <p className="inv-note">
              Phiếu đang được xử lý hoặc bị gián đoạn giữa chừng. Nếu trạng thái này kéo dài, bấm
              “Xác nhận lại” — hệ thống bỏ qua các dòng đã cộng nên không bao giờ cộng trùng tồn kho.
            </p>
          )}
          {data.status === "draft" && (
            <p className="inv-hint">Phiếu nháp chưa ảnh hưởng đến tồn kho.</p>
          )}

          <dl className="inv-dl">
            {info.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          {data.note && <p className="inv-note">{data.note}</p>}

          <h4 className="inv-subtitle">Nguyên liệu ({data.items.length} dòng)</h4>
          <div className="inv-table-wrap flat">
            <table className="inv-table compact">
              <thead>
                <tr>
                  <th>Nguyên liệu</th>
                  <th className="num">Số lượng</th>
                  <th className="num">Đơn giá</th>
                  <th className="num">Thành tiền</th>
                  <th>Số lô</th>
                  <th>Hạn sử dụng</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((it) => {
                  const ex = expiryInfo(it.expiryDate);
                  return (
                    <tr key={it._id}>
                      <td>
                        <div className="inv-name">
                          <b>{it.ingredientName}</b>
                          <small>{it.ingredientCode}{it.note ? ` · ${it.note}` : ""}</small>
                        </div>
                      </td>
                      <td className="num">{fmtQty(it.quantity)} {it.unit}</td>
                      <td className="num">{fmtMoney(it.unitPrice)}</td>
                      <td className="num"><b>{fmtMoney(it.amount)}</b></td>
                      <td>{it.batchNumber || "—"}</td>
                      <td>
                        {it.expiryDate ? fmtDate(it.expiryDate) : "—"}
                        {ex && data.status !== "cancelled" && (
                          <span className={`inv-exp ${ex.level}`}>{ex.text}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3} className="num">Tổng cộng</td>
                  <td className="num"><b>{fmtMoney(data.totalAmount)}</b></td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>

          <ul className="inv-timeline">
            <li>
              <b>Lập phiếu</b> bởi {data.createdByName || "—"} · {fmtDateTime(data.createdAt)}
            </li>
            {data.confirmedAt && (
              <li className="ok">
                <b>Đã nhập kho</b> bởi {data.confirmedByName || "—"} · {fmtDateTime(data.confirmedAt)}
              </li>
            )}
            {data.cancelledAt && (
              <li className="bad">
                <b>Đã hủy</b> bởi {data.cancelledByName || "—"} · {fmtDateTime(data.cancelledAt)}
                {data.cancelReason && <> — {data.cancelReason}</>}
              </li>
            )}
          </ul>
        </>
      )}
    </Modal>
  );
}
