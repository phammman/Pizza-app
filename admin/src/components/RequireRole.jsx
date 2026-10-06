import { Navigate } from "react-router-dom";
import { getRole } from "../untils/auth";

/**
 * Chặn truy cập trực tiếp qua URL vào các trang không thuộc quyền của role hiện tại.
 * Dùng: <Route path="/staff" element={<RequireRole roles={["admin","manager"]}><Staff/></RequireRole>} />
 */
export default function RequireRole({ roles, children }) {
  const role = getRole();

  if (!roles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}
