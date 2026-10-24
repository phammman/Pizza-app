import {
  useEffect,
  useState,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

import api from "../services/api";

import ProductCard from "../components/ProductCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function SearchPage() {

  const [products, setProducts] =
    useState([]);

  const [searchParams] =
    useSearchParams();

  const keyword =
    searchParams.get("q");
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  // ======================
  // FETCH PRODUCTS
  // ======================
  const fetchProducts =
    async () => {

      try {

        const res =
          await api.get(
            `/products?search=${keyword}`
          );

        setProducts(
          res.data.data
        );

      } catch (error) {

        console.error(error);

      }

    };

  useEffect(() => {

    fetchProducts();

  }, [keyword, realtimeVersion]);

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    "catalog:changed",
  );

  return (

    <div className="products-page">

      <h2>

        Kết quả tìm kiếm:
        {" "}
        "{keyword}"

      </h2>

      <div className="products-grid">

        {products.length > 0 ? (

          products.map(
            (product) => (

              <ProductCard
                key={product._id}
                product={product}
              />

            )
          )

        ) : (

          <p>
            Không tìm thấy sản phẩm
          </p>

        )}

      </div>

    </div>
  );
}