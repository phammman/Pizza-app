import { io } from "socket.io-client";

const socket = io(import.meta.env.VITE_API_URL || "http://localhost:5000", {
  autoConnect: false,
  auth: (callback) => callback({ token: localStorage.getItem("token") }),
});

export function syncSocketAuth() {
  socket.auth = (callback) =>
    callback({ token: localStorage.getItem("token") });
  if (socket.connected) socket.disconnect();
  socket.connect();
}

socket.on("connect", () => {
  window.dispatchEvent(new Event("realtime:resync"));
});

export default socket;
