import { useEffect, useMemo, useState } from "react";
import { FaEdit, FaPlus, FaSearch, FaTags, FaTrash } from "react-icons/fa";
import { toast } from "react-toastify";
import api from "../../services/api";
import { confirmAction } from "../../services/notifications";
import "../../style/categories.css";

const emptyForm = { name: "", slug: "" };

function createSlug(value) {
  return value
    .trim()
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [slugWasEdited, setSlugWasEdited] = useState(false);

  const fetchCategories = async () => {
    try {
      const response = await api.get("/categories");
      setCategories(response.data.data || []);
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể tải danh mục");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;

    return categories.filter((category) =>
      `${category.name} ${category.slug}`.toLowerCase().includes(query)
    );
  }, [categories, search]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setForm(emptyForm);
    setSlugWasEdited(false);
    setIsModalOpen(true);
  };

  const openEditModal = (category) => {
    setEditingCategory(category);
    setForm({ name: category.name, slug: category.slug || "" });
    setSlugWasEdited(true);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setIsModalOpen(false);
  };

  const handleNameChange = (event) => {
    const name = event.target.value;
    setForm((current) => ({
      ...current,
      name,
      ...(!editingCategory && !slugWasEdited ? { slug: createSlug(name) } : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim(),
    };

    if (!payload.name || !payload.slug) {
      toast.error("Vui lòng nhập tên và đường dẫn danh mục");
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payload.slug)) {
      toast.error("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang");
      return;
    }

    setIsSaving(true);
    try {
      if (editingCategory) {
        await api.put(`/categories/${editingCategory._id}`, payload);
        toast.success("Cập nhật danh mục thành công");
      } else {
        await api.post("/categories", payload);
        toast.success("Thêm danh mục thành công");
      }

      setIsModalOpen(false);
      await fetchCategories();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể lưu danh mục");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (category) => {
    const confirmed = await confirmAction({
      title: "Xóa danh mục?",
      message: `Bạn có chắc muốn xóa danh mục "${category.name}"?`,
      confirmText: "Xóa danh mục",
    });
    if (!confirmed) return;

    try {
      await api.delete(`/categories/${category._id}`);
      setCategories((current) =>
        current.filter((item) => item._id !== category._id)
      );
      toast.success("Xóa danh mục thành công");
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể xóa danh mục");
    }
  };

  return (
    <main className="category-page">
      <header className="category-header">
        <div>
          <span className="category-eyebrow">Danh mục sản phẩm</span>
          <h2>Quản lý danh mục</h2>
          <p>Tổ chức danh mục để việc quản lý và tìm kiếm sản phẩm dễ dàng hơn.</p>
        </div>
        <button className="category-primary-btn" onClick={openCreateModal}>
          <FaPlus />
          <span>Thêm danh mục</span>
        </button>
      </header>

      <section className="category-summary">
        <div className="category-summary-icon"><FaTags /></div>
        <div>
          <span>Tổng số danh mục</span>
          <strong>{categories.length}</strong>
        </div>
      </section>

      <section className="category-list-card">
        <div className="category-list-toolbar">
          <div>
            <h3>Danh sách danh mục</h3>
            <span>{filteredCategories.length} danh mục</span>
          </div>
          <label className="category-search">
            <FaSearch aria-hidden="true" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tìm theo tên hoặc slug..."
              aria-label="Tìm danh mục"
            />
          </label>
        </div>

        <div className="category-table-wrap">
          <table className="category-table">
            <thead>
              <tr>
                <th>Tên danh mục</th>
                <th>Đường dẫn (slug)</th>
                <th>Ngày tạo</th>
                <th className="category-actions-heading">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td className="category-empty" colSpan={4}>Đang tải danh mục...</td></tr>
              ) : filteredCategories.length === 0 ? (
                <tr>
                  <td className="category-empty" colSpan={4}>
                    {search ? "Không tìm thấy danh mục phù hợp" : "Chưa có danh mục nào"}
                  </td>
                </tr>
              ) : (
                filteredCategories.map((category) => (
                  <tr key={category._id}>
                    <td>
                      <div className="category-name-cell">
                        <span className="category-name-icon"><FaTags /></span>
                        <strong>{category.name}</strong>
                      </div>
                    </td>
                    <td><code className="category-slug">{category.slug}</code></td>
                    <td className="category-date">
                      {category.createdAt
                        ? new Date(category.createdAt).toLocaleDateString("vi-VN")
                        : "—"}
                    </td>
                    <td>
                      <div className="category-row-actions">
                        <button
                          className="category-edit-btn"
                          onClick={() => openEditModal(category)}
                          aria-label={`Sửa ${category.name}`}
                        >
                          <FaEdit /><span>Sửa</span>
                        </button>
                        <button
                          className="category-delete-btn"
                          onClick={() => handleDelete(category)}
                          aria-label={`Xóa ${category.name}`}
                        >
                          <FaTrash />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {isModalOpen && (
        <div className="category-modal-backdrop" onMouseDown={closeModal}>
          <section
            className="category-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="category-modal-heading">
              <div>
                <span>{editingCategory ? "CẬP NHẬT" : "TẠO MỚI"}</span>
                <h3 id="category-modal-title">
                  {editingCategory ? "Sửa danh mục" : "Thêm danh mục"}
                </h3>
              </div>
              <button
                type="button"
                className="category-modal-close"
                onClick={closeModal}
                aria-label="Đóng"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <label className="category-form-field">
                Tên danh mục
                <input
                  autoFocus
                  maxLength={80}
                  value={form.name}
                  onChange={handleNameChange}
                  placeholder="Ví dụ: Pizza"
                  required
                />
              </label>
              <label className="category-form-field">
                Slug
                <input
                  maxLength={100}
                  value={form.slug}
                  onChange={(event) => {
                    setSlugWasEdited(true);
                    setForm((current) => ({ ...current, slug: event.target.value }));
                  }}
                  placeholder="vi-du-pizza"
                  required
                />
                <small>Dùng chữ thường không dấu, số và dấu gạch ngang.</small>
              </label>
              <div className="category-modal-actions">
                <button type="button" onClick={closeModal} disabled={isSaving}>
                  Hủy
                </button>
                <button type="submit" disabled={isSaving}>
                  {isSaving ? "Đang lưu..." : editingCategory ? "Lưu thay đổi" : "Tạo danh mục"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
