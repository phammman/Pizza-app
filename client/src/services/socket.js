import { io } from "socket.io-client";

const socket = io(import.meta.env.VITE_API_URL || "http://localhost:5000");

function joinUserRoom() {
  const userStr = localStorage.getItem("user");
  if (!userStr) return;

  try {
    const user = JSON.parse(userStr);
    const userId = user?._id || user?.id;
    if (userId) {
      socket.emit("join", userId);
    }
  } catch (err) {
    console.log("Không đọc được user từ localStorage:", err);
  }
}

// Trường hợp: đã đăng nhập từ trước, load lại trang / socket reconnect
socket.on("connect", () => {
  joinUserRoom();
});

export default socket;
export { joinUserRoom };