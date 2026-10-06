import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState, useRef } from "react";

import api from "../../services/api";

import "../../style/products.css";

import {toast} from "react-toastify";

export default function AddProduct() {

  const navigate = useNavigate();

  const fileInputRef = useRef(null);

  const [categories, setCategories] = useState([]);

  const [previewImage, setPreviewImage] = useState("");

  const [isDragging, setIsDragging] = useState(false);

  // =========================
  // FORM DATA
  // =========================

  const [formData, setFormData] = useState({
    name: "",
    category: "",
    price: "",
    description: "",
    image: null,
    stock: "",
    isFeatured: false,
  });

  // =========================
  // PIZZA SIZE
  // =========================

  const [sizes, setSizes] = useState([
    { size: "S", price: "", stock: "" },
    { size: "M", price: "", stock: "" },
    { size: "L", price: "", stock: "" },
  ]);

  // =========================
  // LOAD CATEGORY
  // =========================

  useEffect(() => {

    const fetchCategories = async () => {

      try {

        const res = await api.get("/categories");

        setCategories(res.data.data);

      } catch (error) {

        console.error(error);

      }

    };

    fetchCategories();

  }, []);

  // =========================
  // CATEGORY
  // =========================

  const selectedCategorySlug = categories.find(
    (cat) => cat._id === formData.category
  )?.slug;

  const isPizza = selectedCategorySlug === "pizza";

  // =========================
  // INPUT
  // =========================

  const handleChange = (e) => {

    const {
      name,
      value,
      type,
      checked,
    } = e.target;

    setFormData({
      ...formData,
      [name]:
        type === "checkbox"
          ? checked
          : value,
    });

  };

  // =========================
  // SIZE
  // =========================

  const handleSizeChange = (
    index,
    field,
    value
  ) => {

    const updated = [...sizes];

    updated[index][field] = value;

    setSizes(updated);

  };

  // =========================
  // IMAGE
  // =========================

  const handleImageChange = (e) => {

    const file = e.target.files[0];

    if (!file) return;

    setFormData({
      ...formData,
      image: file,
    });

    setPreviewImage(
      URL.createObjectURL(file)
    );

  };

  const handleDrop = (e) => {

    e.preventDefault();

    setIsDragging(false);

    const file =
      e.dataTransfer.files[0];

    if (
      file &&
      file.type.startsWith("image/")
    ) {

      setFormData({
        ...formData,
        image: file,
      });

      setPreviewImage(
        URL.createObjectURL(file)
      );

    }

  };

  const handleRemoveImage = (e) => {

    e.stopPropagation();

    setPreviewImage("");

    setFormData({
      ...formData,
      image: null,
    });

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

  };

  // =========================
  // VALIDATE
  // =========================

  const validate = () => {

    if (!formData.name.trim()) {
      toast.error("Vui lòng nhập tên sản phẩm");
      return false;
    }

    if (!formData.category) {
      toast.error("Vui lòng chọn loại sản phẩm");
      return false;
    }

    if (isPizza) {

      for (const s of sizes) {

        if (!s.price || !s.stock) {

          toast.error(
            `Vui lòng nhập đủ giá và số lượng cho size ${s.size}`
          );

          return false;

        }

      }

    } else {

      if (!formData.price) {

        toast.error("Vui lòng nhập giá");

        return false;

      }

      if (!formData.stock) {

        toast.error("Vui lòng nhập số lượng");

        return false;

      }

    }

    return true;

  };

  // =========================
  // SUBMIT
  // =========================

  const handleSubmit = async () => {

    if (!validate()) return;

    try {

      const token =
        localStorage.getItem("token");

      const data = new FormData();

      data.append(
        "name",
        formData.name
      );

      data.append(
        "category",
        formData.category
      );

      data.append(
        "description",
        formData.description
      );

      data.append(
        "isFeatured",
        formData.isFeatured
      );

      // =========================
      // PIZZA
      // =========================

      if (isPizza) {

        data.append(
          "sizes",
          JSON.stringify(
            sizes.map((s) => ({
              size: s.size,
              price: Number(s.price),
              stock: Number(s.stock),
            }))
          )
        );

      }

      // =========================
      // NORMAL PRODUCT
      // =========================

      else {

        data.append(
          "price",
          Number(formData.price)
        );

        data.append(
          "stock",
          Number(formData.stock)
        );

      }

      if (formData.image) {

        data.append(
          "image",
          formData.image
        );

      }

      await api.post(
        "/products",
        data,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type":
              "multipart/form-data",
          },
        }
      );

      toast.success("Thêm sản phẩm thành công");

      navigate("/products");

    } catch (error) {

      console.error(error);

      toast.error(
        "Lỗi: " +
          (error.response?.data
            ?.message ||
            "Không thể thêm sản phẩm")
      );

    }

  };

  return (

    <div className="add-product">

      {/* HEADER */}
      <div className="title-add">

        <div className="title-left">

          <Link
            className="come-back"
            to="/products"
          >
            &larr;
          </Link>

          <h2>Thêm sản phẩm</h2>

        </div>

        <div className="title-actions">

          <button
            className="cancel"
            onClick={() =>
              navigate("/products")
            }
          >
            Hủy
          </button>

          <button
            className="submit"
            onClick={handleSubmit}
          >
            Lưu sản phẩm
          </button>

        </div>

      </div>

      {/* FORM */}
      <div className="form">

        {/* LEFT */}
        <div className="form-left">

          <label>
            Tên sản phẩm
          </label>

          <input
            type="text"
            name="name"
            placeholder="Nhập tên sản phẩm..."
            value={formData.name}
            onChange={handleChange}
          />

          <label>
            Loại sản phẩm
          </label>

          <select
            name="category"
            value={formData.category}
            onChange={handleChange}
          >

            <option value="">
              -- Chọn loại --
            </option>

            {categories.map((cat) => (

              <option
                key={cat._id}
                value={cat._id}
              >
                {cat.name}
              </option>

            ))}

          </select>

          {/* PIZZA */}
          {isPizza ? (

            <div className="pizza-size-box">

              <label>
                Size pizza
              </label>

              {sizes.map(
                (item, index) => (

                <div
                  className="pizza-size-row"
                  key={item.size}
                >

                  <div className="pizza-size-name">
                    {item.size}
                  </div>

                  <input
                    type="number"
                    placeholder="Giá"
                    min={0}
                    value={item.price}
                    onChange={(e) =>
                      handleSizeChange(
                        index,
                        "price",
                        e.target.value
                      )
                    }
                  />

                  <input
                    type="number"
                    placeholder="Số lượng"
                    min={0}
                    value={item.stock}
                    onChange={(e) =>
                      handleSizeChange(
                        index,
                        "stock",
                        e.target.value
                      )
                    }
                  />

                </div>

              ))}

            </div>

          ) : (

            formData.category && (

              <>

                <label>Giá</label>

                <input
                  type="number"
                  name="price"
                  placeholder="200000"
                  min={0}
                  value={formData.price}
                  onChange={handleChange}
                />

                <label>
                  Số lượng
                </label>

                <input
                  type="number"
                  name="stock"
                  placeholder="10"
                  min={0}
                  value={formData.stock}
                  onChange={handleChange}
                />

              </>

            )

          )}

          <label>Mô tả</label>

          <textarea
            rows={5}
            name="description"
            placeholder="Mô tả sản phẩm..."
            value={formData.description}
            onChange={handleChange}
          />

        </div>

        {/* RIGHT */}
        <div className="form-right">

          <label>
            Ảnh sản phẩm
          </label>

          <div
            className={`image-upload-zone ${
              previewImage
                ? "has-image"
                : ""
            } ${
              isDragging
                ? "dragging"
                : ""
            }`}
            onClick={() =>
              !previewImage &&
              fileInputRef.current?.click()
            }
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() =>
              setIsDragging(false)
            }
            onDrop={handleDrop}
          >

            {previewImage ? (

              <>

                <img
                  src={previewImage}
                  alt="preview"
                  className="upload-preview-img"
                />

                <div className="upload-overlay">

                  <button
                    type="button"
                    className="overlay-btn change"
                    onClick={(e) => {
                      e.stopPropagation();
                      fileInputRef.current?.click();
                    }}
                  >
                    Đổi ảnh
                  </button>

                  <button
                    type="button"
                    className="overlay-btn remove"
                    onClick={
                      handleRemoveImage
                    }
                  >
                    Xóa
                  </button>

                </div>

              </>

            ) : (

              <div className="upload-placeholder">

                <div className="upload-icon-wrap">

                  <svg
                    width="38"
                    height="38"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                  >

                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />

                    <polyline points="17 8 12 3 7 8" />

                    <line
                      x1="12"
                      y1="3"
                      x2="12"
                      y2="15"
                    />

                  </svg>

                </div>

                <p className="upload-title">
                  Kéo thả ảnh vào đây
                </p>

                <p className="upload-sub">
                  hoặc{" "}
                  <span className="upload-browse">
                    nhấn để chọn file
                  </span>
                </p>

              </div>

            )}

          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{
              display: "none",
            }}
            onChange={
              handleImageChange
            }
          />

          <label
            style={{
              marginTop: "20px",
            }}
          >
            Sản phẩm nổi bật
          </label>

          <div className="status-toggle">

            <input
              type="checkbox"
              name="isFeatured"
              checked={
                formData.isFeatured
              }
              onChange={handleChange}
            />

            <span>

              {formData.isFeatured
                ? "Nổi bật"
                : "Không nổi bật"}

            </span>

          </div>

        </div>

      </div>

    </div>

  );

}