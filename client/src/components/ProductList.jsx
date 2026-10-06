import { useState } from "react";
import ProductCard from "./ProductCard";
import { Link } from "react-router-dom";

export default function ProductList({ title, products = [] }) {
  const [showAll, setShowAll] = useState(false);

  const displayedProducts = showAll ? products : products.slice(0, 4);

  return (
    <div className="productList productList-component">
      <h2>{title}</h2>

      <div className="product-list">
        {displayedProducts.map((product) => (
          <ProductCard key={product._id} product={product} />
        ))}
      </div>

      {/* Luôn hiển thị, không cần điều kiện */}
      <div className="Link">
        <Link
          to="#"
          onClick={(e) => {
            e.preventDefault();
            setShowAll((prev) => !prev);
          }}
        >
          {showAll ? "Thu gọn ↑" : "Xem thêm →"}
        </Link>
      </div>

    </div>
  );
}