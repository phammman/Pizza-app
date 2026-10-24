import { CONSUMPTION_STATUS_LABEL } from "./inventoryUtils";

export default function ConsumptionStatusBadge({ status }) {
  if (!status) return <span className="inv-badge locked">Chưa trừ kho</span>;
  return <span className={`inv-badge cs-${status}`}>{CONSUMPTION_STATUS_LABEL[status] || status}</span>;
}
