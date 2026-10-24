import { useEffect } from "react";
import { FaTimes } from "react-icons/fa";

export default function Modal({ title, onClose, children, footer, wide, xwide }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="inv-overlay" onMouseDown={onClose}>
      <div
        className={`inv-modal ${wide ? "wide" : ""} ${xwide ? "xwide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="inv-modal-head">
          <h3>{title}</h3>
          <button className="inv-icon-btn" onClick={onClose} aria-label="Đóng">
            <FaTimes />
          </button>
        </div>
        <div className="inv-modal-body">{children}</div>
        {footer && <div className="inv-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
