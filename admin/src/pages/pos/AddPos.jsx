import { useMemo } from "react";
import '../../style/pos.css';



export default function AddPos({
  products,
  selectedCategory,
  setSelectedCategory,
  onAddProduct,
}) {
  const filteredProducts = useMemo(() => {
    if (!selectedCategory) return products;
    return products.filter((p) => p.category?.slug === selectedCategory);
  }, [products, selectedCategory]);

  const categories = [
    { label: "Tất cả", value: "" },
    { label: "Pizza", value: "pizza" },
    { label: "Gà rán vibe", value: "chickenvibe" },
    { label: "Nui bỏ lò", value: "baked" },
    { label: "Mì Ý", value: "pasta" },
    { label: "Khai vị", value: "appetizer" },
    { label: "Salad", value: "salad" },
    { label: "Đồ uống", value: "drink" },
  ];

  return (
    <>
      <div className="pos-product-section">

        {/* FILTER */}
        <div className="pos-filter">
          {categories.map((cat) => (
            <button
              key={cat.value}
              className={selectedCategory === cat.value ? "active" : ""}
              onClick={() => setSelectedCategory(cat.value)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* PRODUCT LIST */}
        <div className="pos-product-wrapper">
          {filteredProducts.length === 0 ? (
            <div className="pos-empty">
              <svg className="pos-empty-icon" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="32" cy="32" r="28" stroke="#B0ADA7" strokeWidth="2.5"/>
                <path d="M22 32h20M32 22v20" stroke="#B0ADA7" strokeWidth="2.5" strokeLinecap="round"/>
              </svg>
              <p>Không có sản phẩm nào</p>
            </div>
          ) : (
            <div className="pos-product-grid">
              {filteredProducts.map((product) => {
                const displayPrice =
                  product.price || product.sizes?.[0]?.price || 0;
                const isOutOfStock = product.sizes?.length > 0
                  ? product.sizes.every((size) => size.stock < 1)
                  : product.stock < 1;

                return (
                  <div
                    key={product._id}
                    className={`pos-product-card ${isOutOfStock ? "pos-product-out-of-stock" : ""}`}
                    onClick={() => !isOutOfStock && onAddProduct(product)}
                  >
                    {/* Image */}
                    <div className="pos-product-img-wrap">
                      <img src={product.image} alt={product.name} />
                      {product.category?.name && (
                        <span className="pos-product-badge">
                          {product.category.name}
                        </span>
                      )}
                      {isOutOfStock && <span className="pos-product-stock-badge">Hết hàng</span>}
                    </div>

                    {/* Info */}
                    <div className="pos-product-info">
                      <div className="pos-product-name">{product.name}</div>

                      <div className="pos-product-footer">
                        <div className="pos-product-price">
                          {displayPrice.toLocaleString("vi-VN")}đ
                        </div>

                        <button
                          className="pos-btn-add"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isOutOfStock) onAddProduct(product);
                          }}
                          disabled={isOutOfStock}
                        >
                          <svg viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M8 3v10M3 8h10" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
                          </svg>
                          {isOutOfStock ? "Hết hàng" : "Thêm"}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </>
  );
}

