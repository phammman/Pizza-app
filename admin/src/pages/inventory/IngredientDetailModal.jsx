import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import api from "../../services/api";
import Modal from "./Modal";
import StatusBadge from "./StatusBadge";
import {
  CATEGORY_LABEL, TYPE_LABEL, errMsg, fmtDateTime, fmtMoney, fmtQty,
} from "./inventoryUtils";

export default function IngredientDetailModal({ id, canManage, canOperate, onClose, onStock, onEdit }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    api
      .get(`/inventory/ingredients/${id}`)
      .then((res) => setData(res.data.data))
      .catch((e) => {
        toast.error(errMsg(e, "Không tải được chi tiết"));
        onClose();
      });
  }, [id, onClose]);

  const rows = data && [
    ["Mã nguyên liệu", data.code],
    ["Loại", CATEGORY_LABEL[data.category]],
    ["Đơn vị tính", data.unit],
    ["Tồn tối thiểu", `${fmtQty(data.minStock)} ${data.unit}`],
    ["Giá nhập gần nhất", `${fmtMoney(data.importPrice)} / ${data.unit}`],
    ["Giá trị tồn kho", fmtMoney(data.stockValue)],
    ["Nhà cung cấp", data.supplier || "—"],
    ["Cập nhật", fmtDateTime(data.updatedAt)],
  ];

  return (
    <Modal
      wide
      title={data ? data.name : "Chi tiết nguyên liệu"}
      onClose={onClose}
      footer={
        data && (
          <>
            {canOperate && data.isActive && (
              <>
                <button className="inv-btn soft-green" onClick={() => onStock(data, "import")}>Nhập kho</button>
                <button className="inv-btn soft-red" onClick={() => onStock(data, "export")}>Xuất kho</button>
              </>
            )}
            {canManage && data.isActive && (
              <button className="inv-btn ghost" onClick={() => onStock(data, "adjust")}>Điều chỉnh</button>
            )}
            {canManage && (
              <button className="inv-btn primary" onClick={() => onEdit(data)}>Sửa thông tin</button>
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
              <span className="inv-muted">Tồn kho hiện tại</span>
              <div className="inv-detail-qty">
                {fmtQty(data.quantity)} <small>{data.unit}</small>
              </div>
            </div>
            <StatusBadge ingredient={data} />
          </div>

          <dl className="inv-dl">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          {data.note && <p className="inv-note">{data.note}</p>}

          <h4 className="inv-subtitle">Giao dịch gần đây</h4>
          {data.transactions.length === 0 ? (
            <p className="inv-muted">Chưa có giao dịch nào.</p>
          ) : (
            <div className="inv-table-wrap flat">
              <table className="inv-table compact">
                <thead>
                  <tr><th>Thời gian</th><th>Loại</th><th>Thay đổi</th><th>Tồn sau</th><th>Lý do</th><th>Người thực hiện</th></tr>
                </thead>
                <tbody>
                  {data.transactions.map((t) => (
                    <tr key={t._id}>
                      <td>{fmtDateTime(t.createdAt)}</td>
                      <td><span className={`inv-badge ${t.type}`}>{TYPE_LABEL[t.type]}</span></td>
                      <td className={t.change > 0 ? "inv-plus" : "inv-minus"}>
                        {t.change > 0 ? "+" : ""}{fmtQty(t.change)} {t.unit}
                      </td>
                      <td>{fmtQty(t.quantityAfter)} {t.unit}</td>
                      <td>{t.reason || "—"}</td>
                      <td>{t.createdByName || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
