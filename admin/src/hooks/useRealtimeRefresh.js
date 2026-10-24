import { useEffect, useRef } from "react";
import socket from "../services/socket";

export default function useRealtimeRefresh(refresh, events, refreshOnMount = false) {
  const refreshRef = useRef(refresh);
  const eventNames = Array.isArray(events) ? events : [events];
  const eventKey = eventNames.filter(Boolean).join("|");

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const refreshData = () => {
      void refreshRef.current();
    };

    const socketEvents = eventKey.split("|").filter(Boolean);
    socketEvents.forEach((eventName) => socket.on(eventName, refreshData));
    window.addEventListener("realtime:resync", refreshData);
    if (refreshOnMount) refreshData();

    return () => {
      socketEvents.forEach((eventName) =>
        socket.off(eventName, refreshData),
      );
      window.removeEventListener("realtime:resync", refreshData);
    };
  }, [eventKey, refreshOnMount]);
}
