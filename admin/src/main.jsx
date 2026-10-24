import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { syncSocketAuth } from './services/socket.js'

// Lấy token/user từ URL (do client ở port 5173 truyền sang) và lưu vào
// localStorage TRƯỚC khi React mount. Làm việc này ở đây (thay vì trong
// useEffect của AdminLayout) để tránh race condition: nếu để trong
// useEffect, các trang con như Dashboard sẽ mount và gọi API bằng token
// (chưa kịp lưu) trước khi AdminLayout kịp xử lý, gây lỗi 401 và bị
// redirect ngược về client ngay sau khi vừa sang trang admin.
(function bootstrapAuthFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const tokenFromUrl = params.get('token');
  const userFromUrl = params.get('user');

  if (tokenFromUrl) {
    localStorage.setItem('token', tokenFromUrl);
  }

  if (userFromUrl) {
    try {
      const user = JSON.parse(decodeURIComponent(userFromUrl));
      localStorage.setItem('user', JSON.stringify(user));
    } catch (e) {
      console.error('Không parse được user từ URL:', e);
    }
  }

  if (tokenFromUrl || userFromUrl) {
    window.history.replaceState({}, document.title, window.location.pathname);
  }
})();

syncSocketAuth();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)