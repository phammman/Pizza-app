import { STATUS_LABEL } from "./inventoryUtils";

export default function StatusBadge({ ingredient }) {
  if (ingredient.isActive === false) {
    return <span className="inv-badge locked">Ngừng sử dụng</span>;
  }
  return (
    <span className={`inv-badge ${ingredient.status}`}>
      {STATUS_LABEL[ingredient.status]}
    </span>
  );
}
