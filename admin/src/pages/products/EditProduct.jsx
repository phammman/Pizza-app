import { Link, useNavigate, useParams } from "react-router-dom";
import { useEffect, useState, useRef } from "react";
import api from "../../services/api";
import "../../style/products.css";
import { CameraOutlined } from "@ant-design/icons";
import {toast} from "react-toastify";
import { confirmAction } from "../../services/notifications";

export default function EditProduct() {
  const navigate = useNavigate();
  const { id } = useParams();
  const fileInputRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [previewImage, setPreviewImage] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isNewFile, setIsNewFile] = useState(false);
  const [productName, setProductName] = useState("");

  // =========================
  // PIZZA CHECK
  // =========================
  const isPizzaCategory = (categoryId) => {
    const cat = categories.find((c) => c._id === categoryId);
    return cat?.slug === "pizza";
  };

  // =========================
  // FORM DATA
  // =========================
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    description: "",
    image: null,
    price: "",
    stock: 0,
    sizes: [
      { size: "S", price: "", stock: 0 },
      { size: "M", price: "", stock: 0 },
      { size: "L", price: "", stock: 0 },
    ],
    isFeatured: false,
  });

  // =========================
  // LOAD DATA
  // =========================
  useEffect(() => {
    const fetchData = async () => {
      try {
        const catRes = await api.get("/categories");
        setCategories(catRes.data.data);

        const productRes = await api.get(`/products/${id}`);
        const product = productRes.data.data;

        setProductName(product.name || "Sản phẩm");

        const pizzaSizes = product.sizes?.length > 0
          ? [
              { size: "S", price: product.sizes.find((s) => s.size === "S")?.price || "", stock: product.sizes.find((s) => s.size === "S")?.stock || 0 },
              { size: "M", price: product.sizes.find((s) => s.size === "M")?.price || "", stock: product.sizes.find((s) => s.size === "M")?.stock || 0 },
              { size: "L", price: product.sizes.find((s) => s.size === "L")?.price || "", stock: product.sizes.find((s) => s.size === "L")?.stock || 0 },
            ]
          : [
              { size: "S", price: "", stock: 0 },
              { size: "M", price: "", stock: 0 },
              { size: "L", price: "", stock: 0 },
            ];

        setFormData({
          name: product.name || "",
          category: product.category?._id || "",
          description: product.description || "",
          image: product.image || "",
          price: product.price || "",
          stock: product.stock || 0,
          sizes: pizzaSizes,
          isFeatured: product.isFeatured || false,
        });

        setPreviewImage(product.image || "");
      } catch (error) {
        console.error(error);
      }
    };

    fetchData();
  }, [id]);

  // =========================
  // INPUT CHANGE
  // =========================
  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // =========================
  // SIZE CHANGE
  // =========================
  const handleSizeChange = (index, field, value) => {
    const updatedSizes = [...formData.sizes];
    updatedSizes[index][field] = value;
    setFormData({ ...formData, sizes: updatedSizes });
  };

  // =========================
  // IMAGE
  // =========================
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFormData({ ...formData, image: file });
    setPreviewImage(URL.createObjectURL(file));
    setIsNewFile(true);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      setFormData({ ...formData, image: file });
      setPreviewImage(URL.createObjectURL(file));
      setIsNewFile(true);
    }
  };

  const handleRemoveImage = (e) => {
    e.stopPropagation();
    setPreviewImage("");
    setFormData({ ...formData, image: null });
    setIsNewFile(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // =========================
  // DELETE PRODUCT
  // =========================
  const handleDelete = async () => {
    const confirmDelete = await confirmAction({
      title: "Xóa sản phẩm?",
      message: `Bạn có chắc muốn xóa "${productName}" không?`,
      confirmText: "Xóa sản phẩm",
    });
    if (!confirmDelete) return;

    try {
      const token = localStorage.getItem("token");
      await api.delete(`/products/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("Đã xóa sản phẩm");
      navigate("/products");
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể xóa");
    }
  };

  // =========================
  // SUBMIT
  // =========================
  const handleSubmit = async () => {
    try {
      const token = localStorage.getItem("token");
      const data = new FormData();

      data.append("name", formData.name);
      data.append("category", formData.category);
      data.append("description", formData.description);
      data.append("isFeatured", formData.isFeatured);

      // =========================
      // PIZZA
      // =========================
      if (isPizzaCategory(formData.category)) {
        const validSizes = formData.sizes.filter((s) => s.price && Number(s.price) > 0);
        data.append("sizes", JSON.stringify(validSizes.map((s) => ({ size: s.size, price: Number(s.price), stock: Number(s.stock) }))));
      } else {
        // =========================
        // PRODUCT THƯỜNG
        // =========================
        data.append("price", Number(formData.price));
        data.append("stock", Number(formData.stock));
      }

      if (isNewFile && formData.image instanceof File) {
        data.append("image", formData.image);
      }

      await api.put(`/products/${id}`, data, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });

      toast.success("Cập nhật thành công");
      navigate("/products");
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Không thể cập nhật sản phẩm");
    }
  };

  return (
    <div className="add-product">

      {/* HEADER */}
      <div className="title-add">
        <div className="title-left">
          <Link className="come-back" to="/products">&larr;</Link>
          <h2>{productName}</h2>
        </div>
        <div className="title-actions">
          <button className="cancel" onClick={() => navigate("/products")}>Hủy</button>
          <button className="submit" onClick={handleSubmit}>Cập nhật</button>
        </div>
      </div>

      {/* FORM */}
      <div className="form">

        {/* LEFT */}
        <div className="form-left">
          <label>Tên sản phẩm</label>
          <input type="text" name="name" value={formData.name} onChange={handleChange} />

          <label>Loại sản phẩm</label>
          <select name="category" value={formData.category} onChange={handleChange}>
            <option value="">-- Chọn loại --</option>
            {categories.map((cat) => (
              <option key={cat._id} value={cat._id}>{cat.name}</option>
            ))}
          </select>

          {/* ========================= */}
          {/* PIZZA */}
          {/* ========================= */}
          {isPizzaCategory(formData.category) ? (
            <div className="pizza-sizes-box">
              <label>Size pizza</label>
              {formData.sizes.map((item, index) => (
                <div key={item.size} className="size-row">
                  <div className="size-label">Size {item.size}</div>
                  <input type="number" placeholder="Giá" min={0} value={item.price} onChange={(e) => handleSizeChange(index, "price", e.target.value)} />
                  <input type="number" placeholder="Tồn kho" min={0} value={item.stock} onChange={(e) => handleSizeChange(index, "stock", e.target.value)} />
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* PRODUCT THƯỜNG */}
              <label>Giá</label>
              <input type="number" name="price" min={0} value={formData.price} onChange={handleChange} />

              <label>Tồn kho</label>
              <input type="number" name="stock" min={0} value={formData.stock} onChange={handleChange} />
            </>
          )}

          <label>Mô tả</label>
          <textarea rows={4} name="description" value={formData.description} onChange={handleChange} />
        </div>

        {/* RIGHT */}
        <div className="form-right">
          <label>Ảnh sản phẩm</label>

          <div
            className={`image-upload-zone ${previewImage ? "has-image" : ""} ${isDragging ? "dragging" : ""}`}
            onClick={() => !previewImage && fileInputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
          >
            {previewImage ? (
              <>
                <img src={previewImage} alt="preview" className="upload-preview-img" />
                <div className="upload-overlay">
                  <button type="button" className="overlay-btn change" onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}>Đổi ảnh</button>
                  <button type="button" className="overlay-btn remove" onClick={handleRemoveImage}>Xóa</button>
                </div>
                {isNewFile && formData.image?.name && (
                  <div className="upload-filename">📎 {formData.image.name}</div>
                )}
              </>
            ) : (
              <div className="upload-placeholder">
                <div className="upload-icon-wrap"><CameraOutlined /></div>
                <p className="upload-title">Kéo thả ảnh vào đây</p>
                <p className="upload-sub">hoặc <span className="upload-browse">nhấn để chọn file</span></p>
              </div>
            )}
          </div>

          <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageChange} />

          {/* FEATURED */}
          <label style={{ marginTop: "20px" }}>Sản phẩm nổi bật</label>
          <div className="status-toggle">
            <input type="checkbox" checked={formData.isFeatured} onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })} />
            <span>{formData.isFeatured ? "Nổi bật" : "Không nổi bật"}</span>
          </div>
        </div>

      </div>

      {/* DELETE */}
      <div className="delete-zone">
        <button className="btn-delete" onClick={handleDelete}>Xóa sản phẩm</button>
      </div>

    </div>
  );
}