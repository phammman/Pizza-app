import { useEffect, useState } from "react";
import api from "../services/api";
import ProductList from "./ProductList";
import { isPromotionActive } from "../untils/promotion";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function PromoSection() {
  const [promoProducts, setPromoProducts] = useState([]);
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    ["catalog:changed"],
  );

  useEffect(() => {
    let isMounted = true;

    const fetchPromoProducts = async () => {
      try {
        const res = await api.get("/products?limit=1000");

        const products = res.data?.data || [];

        // Chỉ lấy sản phẩm có khuyến mãi ĐANG CÒN HIỆU LỰC
        // (đúng thời hạn startDate -> endDate), không lấy khuyến mãi đã hết hạn.
        const active = products.filter((p) => isPromotionActive(p.promotion));

        if (isMounted) setPromoProducts(active);
      } catch (error) {
        console.error(error);
      }
    };

    fetchPromoProducts();

    return () => {
      isMounted = false;
    };
  }, [realtimeVersion]);

  // Không có khuyến mãi nào đang chạy -> không hiển thị section
  if (promoProducts.length === 0) return null;

  return (
    <ProductList
      title="🔥 Khuyến mãi hot"
      products={promoProducts}
    />
  );
}
