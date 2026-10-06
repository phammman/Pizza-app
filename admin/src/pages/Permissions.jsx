import { useEffect, useState } from "react";
import api from "../services/api";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import "../style/staff.css";
import { FaInfoCircle, FaUser, FaUserShield, FaUserTie } from "react-icons/fa";

const ROLE_OPTIONS = [
  { value: "staff", label: "Nhân viên" },
  { value: "manager", label: "Quản trị viên" },
];

export default function Permissions() {
  const [staffs, setStaffs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchStaffs = async () => {
    try {
      const token = localStorage.getItem("token");

      const res = await api.get("/employees", {
        headers: { Authorization: `Bearer ${token}` },
      });

      setStaffs(res.data.data);
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.message || "Không thể tải danh sách nhân viên"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStaffs();
  }, []);

  const handleChangeRole = async (staff, newRole) => {
    if (newRole === staff.role) return;

    const result = await Swal.fire({
      title: "Đổi vai trò?",
      text: `Đổi vai trò của "${staff.name}" thành "${
        ROLE_OPTIONS.find((r) => r.value === newRole)?.label
      }"?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Đồng ý",
      cancelButtonText: "Hủy",
      reverseButtons: true,
    });

    if (!result.isConfirmed) return;

    try {
      const token = localStorage.getItem("token");

      await api.put(
        `/employees/${staff._id}/role`,
        { role: newRole },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setStaffs((prev) =>
        prev.map((s) => (s._id === staff._id ? { ...s, role: newRole } : s))
      );

      toast.success("Cập nhật vai trò thành công");
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.message || "Không thể đổi vai trò"
      );
    }
  };

  return (
    <main className="permissions-page">
      <header className="staff-page-header">
        <div>
          <span className="staff-eyebrow">QUẢN TRỊ HỆ THỐNG</span>
          <h1>Phân quyền</h1>
          <p>Quản lý vai trò và phạm vi truy cập của đội ngũ.</p>
        </div>
        <div className="permissions-count">
          <span className="staff-summary-icon"><FaUserShield aria-hidden="true" /></span>
          <div><strong>{staffs.length}</strong><span>Tài khoản nhân viên</span></div>
        </div>
      </header>

      <section className="permissions-overview" aria-label="Mô tả quyền theo vai trò">
        <div className="permissions-overview-heading">
          <span className="permissions-info-icon"><FaInfoCircle aria-hidden="true" /></span>
          <div>
            <h2>Phạm vi quyền truy cập</h2>
            <p>Vai trò Admin có toàn quyền và không hiển thị trong danh sách bên dưới.</p>
          </div>
        </div>
        <div className="permissions-role-grid">
          <article className="permissions-role-card">
            <span className="permissions-role-icon permissions-manager-icon"><FaUserTie aria-hidden="true" /></span>
            <div><strong>Quản trị viên</strong><p>Quản lý nhân viên, sản phẩm và khuyến mãi; không truy cập Tài khoản và Phân quyền.</p></div>
          </article>
          <article className="permissions-role-card">
            <span className="permissions-role-icon permissions-staff-icon"><FaUser aria-hidden="true" /></span>
            <div><strong>Nhân viên</strong><p>Chỉ xem Sản phẩm và Khuyến mãi; không truy cập Tài khoản, Phân quyền hoặc Quản lý nhân viên.</p></div>
          </article>
        </div>
      </section>

      <section className="staff-list-card permissions-list-card">
        <div className="staff-list-toolbar">
          <div>
            <h2>Vai trò nhân viên</h2>
            <p>Chọn vai trò mới để cập nhật quyền truy cập.</p>
          </div>
        </div>

        <div className="staff-table-wrap">
          <table className="staff-table permissions-table">
            <thead>
              <tr>
                <th>Nhân viên</th>
                <th>Vai trò hiện tại</th>
                <th>Thay đổi vai trò</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="3" className="staff-table-empty">Đang tải danh sách...</td></tr>
              ) : staffs.length === 0 ? (
                <tr><td colSpan="3" className="staff-table-empty">Chưa có nhân viên nào.</td></tr>
              ) : (
                staffs.map((staff) => (
                  <tr key={staff._id}>
                    <td>
                      <div className="staff-person">
                        <span className="staff-avatar">{staff.name?.charAt(0)?.toUpperCase() || "N"}</span>
                        <span className="staff-person-details">
                          <strong>{staff.name}</strong>
                          <span>{staff.email}</span>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className={`staff-role-badge staff-role-${staff.role}`}>
                        {ROLE_OPTIONS.find((role) => role.value === staff.role)?.label || staff.role}
                      </span>
                    </td>
                    <td>
                      <select
                        className="permissions-role-select"
                        value={staff.role}
                        aria-label={`Đổi vai trò của ${staff.name}`}
                        onChange={(event) => handleChangeRole(staff, event.target.value)}
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role.value} value={role.value}>{role.label}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
