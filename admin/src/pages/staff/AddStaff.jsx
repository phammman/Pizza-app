import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../../style/staff.css";
import api from "../../services/api";
import { toast } from "react-toastify";
import { getRole } from "../../untils/auth";

export default function AddEmployee() {

  const navigate = useNavigate();
  const currentRole = getRole();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "staff",
    password: "",
    isActive: true,
  });

  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {

    const { name, value, type, checked } = e.target;

    setFormData({
      ...formData,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    });

  };

  const handleSubmit = async () => {

    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error("Vui lòng nhập đủ họ tên và email");
      return;
    }

    if (!formData.password || formData.password.length < 6) {
      toast.error("Mật khẩu tối thiểu 6 ký tự");
      return;
    }

    try {

      setSaving(true);

      const token =
        localStorage.getItem("token");

      // manager không được tạo thêm manager -> luôn gửi "staff"
      const role =
        currentRole === "manager" ? "staff" : formData.role;

      await api.post(
        "/employees",
        {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          role,
          password: formData.password,
          isActive: formData.isActive,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      toast.success(
        "Thêm nhân viên thành công"
      );

      navigate("/staff");

    } catch (error) {

      console.error(error);

      toast.error(
        error.response?.data?.message ||
        "Không thể thêm nhân viên"
      );

    } finally {
      setSaving(false);
    }

  };

  return (
    <div className="emp-add-wrapper">

      <div className="emp-add-header">
        <Link
          to="/staff"
          className="emp-back"
        >
          &larr;
        </Link>

        <h2>Thêm nhân viên</h2>
      </div>

      <div className="emp-add-form">

        {/* LEFT */}
        <div className="emp-left">

          <label>Họ và tên</label>
          <input
            type="text"
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="Nguyễn Văn A"
          />

          <label>Email</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            placeholder="email@gmail.com"
          />

          <label>Số điện thoại</label>
          <input
            type="text"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            placeholder="0123456789"
          />

          <label>Chức vụ</label>
          <select
            name="role"
            value={currentRole === "manager" ? "staff" : formData.role}
            onChange={handleChange}
            disabled={currentRole === "manager"}
          >
            <option value="staff">
              Nhân viên
            </option>

            {currentRole !== "manager" && (
              <option value="manager">
                Quản trị viên
              </option>
            )}
          </select>

          {currentRole === "manager" && (
            <small style={{ color: "#888" }}>
              Quản trị viên chỉ được tạo tài khoản Nhân viên.
            </small>
          )}

        </div>

        {/* RIGHT */}
        <div className="emp-right">

          <label>Trạng thái</label>

          <div className="emp-status">
            <input
              type="checkbox"
              name="isActive"
              checked={formData.isActive}
              onChange={handleChange}
            />

            <span>
              Đang làm việc
            </span>
          </div>

          <label>Mật khẩu</label>

          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            placeholder="Tối thiểu 6 ký tự"
          />

        </div>

      </div>

      <div className="emp-actions">

        <button
          className="emp-cancel"
          onClick={() =>
            navigate("/staff")
          }
        >
          Hủy
        </button>

        <button
          className="emp-save"
          onClick={handleSubmit}
          disabled={saving}
        >
          {saving ? "Đang lưu..." : "Thêm nhân viên"}
        </button>

      </div>

    </div>
  );
}
