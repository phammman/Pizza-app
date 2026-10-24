import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import ProductCard from "../components/ProductCard";
import SkeletonCard from "../components/SkeletonCard";
import { isPromotionActive } from "../untils/promotion";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function Promotion() {
  const navigate = useNavigate();

  const [promoProducts, setPromoProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    "catalog:changed",
  );

  useEffect(() => {
    let isMounted = true;

    const fetchPromoProducts = async () => {
      try {
        setLoading(true);

        const res = await api.get("/products?limit=1000");

        const products = res.data?.data || [];

        // Chỉ hiển thị sản phẩm có khuyến mãi ĐANG CÒN HIỆU LỰC
        // (nằm trong khoảng startDate -> endDate). Khuyến mãi đã hết hạn
        // sẽ không xuất hiện ở đây và giá sẽ tự trở về giá gốc.
        const active = products.filter((p) => isPromotionActive(p.promotion));

        if (isMounted) setPromoProducts(active);
      } catch (error) {
        console.error(error);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchPromoProducts();

    return () => {
      isMounted = false;
    };
  }, [realtimeVersion]);

  return (
    <div className="promotionList">
      <h2>Khuyến mãi hot</h2>

      {loading ? (
        <div className="product-list loading">
          {Array.from({ length: 8 }).map((_, index) => (
            <SkeletonCard key={index} />
          ))}
        </div>
      ) : promoProducts.length > 0 ? (
        <div className="product-list">
          {promoProducts.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      ) : (
        <p style={{ margin: "0 5% 5%", color: "#888" }}>
          Hiện chưa có sản phẩm nào đang khuyến mãi. Quay lại sau nhé!
        </p>
      )}
    </div>
  );
}
