import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import "../../style/staff.css";
import api from "../../services/api";
import { toast } from "react-toastify";
import { ROLE_LABEL } from "../../untils/auth";

export default function EditStaff() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "staff",
    isActive: true,
    password: "",
  });

  // =========================
  // FETCH STAFF
  // =========================
  useEffect(() => {
    const fetchStaff = async () => {
      try {
        const token = localStorage.getItem("token");

        const res = await api.get(`/employees/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = res.data.data;

        setFormData({
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "staff",
          isActive: data.isActive !== false,
          password: "",
        });
      } catch (error) {
        console.error(error);
        toast.error(
          error.response?.data?.message || "Không thể tải thông tin nhân viên"
        );
        navigate("/staff");
      } finally {
        setLoading(false);
      }
    };

    fetchStaff();
  }, [id, navigate]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  // =========================
  // SAVE
  // =========================
  const handleSubmit = async () => {
    if (!formData.name.trim() || !formData.email.trim()) {
      toast.error("Vui lòng nhập đủ họ tên và email");
      return;
    }

    try {
      setSaving(true);

      const token = localStorage.getItem("token");

      const payload = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        isActive: formData.isActive,
      };

      // chỉ gửi password nếu admin/manager thực sự muốn đổi
      if (formData.password) {
        payload.password = formData.password;
      }

      await api.put(`/employees/${id}`, payload, {
        headers: { Authorization: `Bearer ${token}` },
      });

      toast.success("Cập nhật nhân viên thành công");
      navigate("/staff");
    } catch (error) {
      console.error(error);
      toast.error(
        error.response?.data?.message || "Không thể cập nhật nhân viên"
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="emp-add-wrapper">Đang tải...</div>;
  }

  return (
    <div className="emp-add-wrapper">
      <div className="emp-add-header">
        <Link to="/staff" className="emp-back">
          &larr;
        </Link>

        <h2>Sửa nhân viên</h2>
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
          <input
            type="text"
            value={ROLE_LABEL[formData.role] || formData.role}
            disabled
            title="Đổi vai trò ở trang Phân quyền"
          />
          <small style={{ color: "#888" }}>
            Muốn đổi vai trò, vào trang "Phân quyền".
          </small>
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
            <span>Đang làm việc</span>
          </div>

          <label>Đặt lại mật khẩu (để trống nếu không đổi)</label>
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
        <button className="emp-cancel" onClick={() => navigate("/staff")}>
          Hủy
        </button>

        <button className="emp-save" onClick={handleSubmit} disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>
      </div>
    </div>
  );
}
