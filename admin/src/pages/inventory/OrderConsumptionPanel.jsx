import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import { getRole, canOperateInventory } from "../../untils/auth";
import ConsumptionStatusBadge from "./ConsumptionStatusBadge";
import ConsumptionDetailModal from "./ConsumptionDetailModal";
import { fmtMoney } from "./inventoryUtils";

import "../../style/inventory.css";

// Thẻ "Nguyên liệu tiêu hao" trên trang Chi tiết đơn hàng (liên kết Order ↔ Inventory)
export default function OrderConsumptionPanel({ orderId, orderStatus }) {
  const [info, setInfo] = useState(null);
  const [open, setOpen] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;

    api
      .get(`/consumptions/order/${orderId}`)
      .then((res) => !cancelled && setInfo(res.data.data))
      .catch(() => !cancelled && setInfo(false)); // không có quyền / lỗi -> ẩn thẻ

    return () => {
      cancelled = true;
    };
  }, [orderId, orderStatus, reload]);

  const close = useCallback(() => setOpen(false), []);
  const changed = useCallback(() => setReload((n) => n + 1), []);

  if (!info) return null;

  const c = info.consumption;
  const shortCount = c?.status === "insufficient" ? c.shortages.length : info.preview?.lines.filter((l) => !l.enough).length || 0;
  const missingCount = (c?.missingRecipes?.length ? c.missingRecipes : info.preview?.missingRecipes || []).length;

  return (
    <div className="detail-card">
      <div className="card-title">Nguyên liệu tiêu hao</div>

      <div className="summary-row">
        <span>Trạng thái</span>
        <strong><ConsumptionStatusBadge status={c?.status} /></strong>
      </div>

      {c && c.status !== "insufficient" && (
        <>
          <div className="summary-row">
            <span>Số nguyên liệu</span>
            <strong>{c.lines.length}</strong>
          </div>
          <div className="summary-row">
            <span>Giá trị nguyên liệu</span>
            <strong>{fmtMoney(c.totalValue)}</strong>
          </div>
        </>
      )}

      {!c && <p className="inv-hint">Nguyên liệu sẽ được trừ tự động khi đơn được xác nhận.</p>}
      {shortCount > 0 && <p className="inv-tag bad inv-tag-block">Thiếu {shortCount} nguyên liệu</p>}
      {missingCount > 0 && <p className="inv-tag warn inv-tag-block">{missingCount} món chưa có định mức</p>}

      <button className="inv-btn ghost sm inv-panel-btn" onClick={() => setOpen(true)}>
        Xem chi tiết tiêu hao
      </button>

      {open && (
        <ConsumptionDetailModal
          orderId={orderId}
          canOperate={canOperateInventory(getRole())}
          hideOrderLink
          onClose={close}
          onChanged={changed}
        />
      )}
    </div>
  );
}
