import { useEffect, useState } from "react";

import "../../style/staff.css";

import api from "../../services/api";

import Swal from "sweetalert2";

import { toast } from "react-toastify";

import { Link } from "react-router-dom";

import { getRole, ROLE_LABEL } from "../../untils/auth";
import { FaEdit, FaPlus, FaSearch, FaTrash, FaUserCheck, FaUsers, FaUserTie } from "react-icons/fa";

export default function Staff() {

  const [staffs, setStaffs] = useState([]);

  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);

  const currentRole = getRole();



  // =========================
  // FETCH STAFF
  // =========================

  const fetchStaffs = async () => {

    try {

      const token =
        localStorage.getItem("token");

      const res = await api.get(
        "/employees",
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setStaffs(res.data.data);

    } catch (error) {

      console.error(error);

      toast.error(
        error.response?.data?.message ||
        "Không thể tải nhân viên"
      );

    } finally {

      setLoading(false);

    }

  };



  useEffect(() => {

    fetchStaffs();

  }, []);



  // =========================
  // DELETE STAFF
  // =========================

  const handleDelete = async (id) => {

    const result = await Swal.fire({

      title: "Xóa nhân viên?",

      text: "Nhân viên sẽ bị xóa vĩnh viễn!",

      icon: "warning",

      showCancelButton: true,

      confirmButtonColor: "#e53935",

      cancelButtonColor: "#6b7280",

      confirmButtonText: "Xóa",

      cancelButtonText: "Hủy",

      reverseButtons: true,

    });

    if (!result.isConfirmed) return;

    try {

      const token =
        localStorage.getItem("token");

      await api.delete(

        `/employees/${id}`,

        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }

      );

      setStaffs(

        staffs.filter(
          (item) => item._id !== id
        )

      );

      toast.success(
        "Xóa nhân viên thành công"
      );

    } catch (error) {

      console.error(error);

      toast.error(
        error.response?.data?.message ||
        "Không thể xóa"
      );

    }

  };



  // =========================
  // SEARCH
  // =========================

  const keyword = search.trim().toLowerCase();
  const filtered = staffs.filter((staff) =>
    `${staff.name || ""} ${staff.email || ""} ${staff.phone || ""}`
      .toLowerCase()
      .includes(keyword)
  );
  const activeCount = staffs.filter((staff) => staff.isActive !== false).length;
  const managerCount = staffs.filter((staff) => staff.role === "manager").length;



  return (

    <main className="staff-page">
      <header className="staff-page-header">
        <div>
          <span className="staff-eyebrow">ĐỘI NGŨ</span>
          <h1>Quản lý nhân viên</h1>
          <p>Theo dõi thông tin, vai trò và trạng thái làm việc của nhân viên.</p>
        </div>
        <Link to="/addStaff" className="staff-primary-btn">
          <FaPlus aria-hidden="true" />
          Thêm nhân viên
        </Link>
      </header>

      <section className="staff-summary" aria-label="Tổng quan nhân viên">
        <article className="staff-summary-card">
          <span className="staff-summary-icon"><FaUsers aria-hidden="true" /></span>
          <div><span>Tổng nhân viên</span><strong>{staffs.length}</strong></div>
        </article>
        <article className="staff-summary-card">
          <span className="staff-summary-icon staff-summary-icon-green"><FaUserCheck aria-hidden="true" /></span>
          <div><span>Đang làm việc</span><strong>{activeCount}</strong></div>
        </article>
        <article className="staff-summary-card">
          <span className="staff-summary-icon staff-summary-icon-purple"><FaUserTie aria-hidden="true" /></span>
          <div><span>Quản trị viên</span><strong>{managerCount}</strong></div>
        </article>
      </section>

      <section className="staff-list-card">
        <div className="staff-list-toolbar">
          <div>
            <h2>Danh sách nhân viên</h2>
            <p>{filtered.length} kết quả</p>
          </div>
          <label className="staff-search">
            <FaSearch aria-hidden="true" />
            <input
              type="search"
              placeholder="Tìm theo tên, email hoặc số điện thoại..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        <div className="staff-table-wrap">
          <table className="staff-table">
            <thead>
              <tr>
                <th>Nhân viên</th>
                <th>Số điện thoại</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Hành động</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="staff-table-empty">Đang tải danh sách...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan="6" className="staff-table-empty">Không tìm thấy nhân viên phù hợp.</td></tr>
              ) : (
                filtered.map((staff) => {
                  const canModify = !(currentRole === "manager" && staff.role === "manager");
                  return (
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
                      <td>{staff.phone || "—"}</td>
                      <td><span className={`staff-role-badge staff-role-${staff.role}`}>{ROLE_LABEL[staff.role] || staff.role}</span></td>
                      <td>
                        <span className={`staff-status-badge ${staff.isActive === false ? "is-inactive" : "is-active"}`}>
                          <span />
                          {staff.isActive === false ? "Đã nghỉ" : "Đang làm việc"}
                        </span>
                      </td>
                      <td>{staff.createdAt ? new Date(staff.createdAt).toLocaleDateString("vi-VN") : "—"}</td>
                      <td>
                        <div className="staff-row-actions">
                          {canModify ? (
                            <>
                              <Link to={`/editStaff/${staff._id}`} className="staff-action-btn staff-edit-btn" aria-label={`Sửa ${staff.name}`} title="Sửa nhân viên">
                                <FaEdit aria-hidden="true" />
                              </Link>
                              <button type="button" className="staff-action-btn staff-delete-btn" aria-label={`Xóa ${staff.name}`} title="Xóa nhân viên" onClick={() => handleDelete(staff._id)}>
                                <FaTrash aria-hidden="true" />
                              </button>
                            </>
                          ) : <span className="staff-no-actions">Không có thao tác</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>

  );

}