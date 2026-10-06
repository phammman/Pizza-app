import { RECEIPT_STATUS_LABEL } from "./inventoryUtils";

export default function ReceiptStatusBadge({ status }) {
  return <span className={`inv-badge rc-${status}`}>{RECEIPT_STATUS_LABEL[status] || status}</span>;
}
