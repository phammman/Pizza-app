import { useEffect, useState } from "react";
import { isPromotionActive } from "../untils/promotion";

export function usePromotionCountdown(promotion) {
  const endTime = promotion?.endDate ? new Date(promotion.endDate).getTime() : null;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endTime || Number.isNaN(endTime)) return undefined;

    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [endTime]);

  const currentDate = new Date(now);
  const active = isPromotionActive(promotion, currentDate);
  const remainingMs = endTime ? Math.max(0, endTime - now) : null;

  return {
    isActive: active,
    remainingMs,
  };
}

function formatRemainingTime(remainingMs) {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");

  return days > 0 ? `${days} ngày ${clock}` : clock;
}

export default function PromotionCountdown({ remainingMs, className = "" }) {
  if (!remainingMs || remainingMs <= 0) return null;

  return (
    <span className={`promotion-countdown ${className}`.trim()}>
      Còn {formatRemainingTime(remainingMs)}
    </span>
  );
}