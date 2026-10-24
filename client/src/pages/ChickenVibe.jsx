import { useEffect, useState } from "react";
import api from "../services/api";
import ProductCard from "../components/ProductCard";
import SkeletonCard from "../components/SkeletonCard";
import useRealtimeRefresh from "../hooks/useRealtimeRefresh";

export default function ChickenVibe() {
  const [products, setProducts] = useState([]);
  const [initialLoad, setInitialLoad] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [realtimeVersion, setRealtimeVersion] = useState(0);

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    "catalog:changed",
  );

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Reset page khi search/sort thay đổi
  useEffect(() => {
    setPage(1);
  }, [search, sort]);

  // Fetch products
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        setIsFetching(true);
        const res = await api.get(
          `/products?category=chickenvibe&search=${search}&page=${page}&limit=8&sort=${sort}`
        );
        setProducts(res.data.data);
        setTotalPages(res.data.pagination.totalPages);
      } catch (error) {
        console.error(error);
      } finally {
        setIsFetching(false);
        setInitialLoad(false);
      }
    };

    fetchProducts();
  }, [search, sort, page, realtimeVersion]);

  return (
    <>
      <div className="productList">

        {/* TITLE + SORT */}
        <div className="title-search">
          <h2>Gà rán Vibe</h2>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="">Sắp xếp</option>
            <option value="price_asc">Giá tăng dần</option>
            <option value="price_desc">Giá giảm dần</option>
            <option value="newest">Mới nhất</option>
          </select>
        </div>

        {/* PRODUCT LIST */}
        <div className={`product-list ${isFetching && !initialLoad ? "loading" : ""}`}>

          {/* SKELETON — chỉ hiện lần đầu */}
          {initialLoad &&
            Array.from({ length: 8 }).map((_, index) => (
              <SkeletonCard key={index} />
            ))}

          {/* EMPTY */}
          {!initialLoad && !isFetching && products.length === 0 && (
            <div className="empty-state">
              <img
                src="https://cdn-icons-png.flaticon.com/512/7486/7486740.png"
                alt=""
              />
              <h3>Không tìm thấy sản phẩm</h3>
              <p>Hãy thử lại nhé</p>
            </div>
          )}

          {/* PRODUCTS — giữ data cũ khi chuyển trang */}
          {!initialLoad &&
            products.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
        </div>
      </div>

      {/* PAGINATION */}
      <div className="pagination">
        <button
          disabled={page === 1 || isFetching}
          onClick={() => setPage(page - 1)}
        >
          Prev
        </button>

        <span>
          Trang {page} / {totalPages}
        </span>

        <button
          disabled={page === totalPages || isFetching}
          onClick={() => setPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}