import { useEffect, useState } from "react"
import ProductList from "./ProductList"
import api from "../services/api"
import useRealtimeRefresh from "../hooks/useRealtimeRefresh"

export default function MenuSection() {
  const [pizzaProducts, setPizzaProducts] = useState([])
  const [chickenVibeProducts, setChickenVibeProducts] = useState([])
  const [pastaProducts, setPastaProducts] = useState([])
  const [bakedProducts, setBakedProducts] = useState([])
  const [appetizerProducts, setAppetizerProducts] = useState([])
  const [saladProducts, setSaladProducts] = useState([])
  const [drinkProducts, setDrinkProducts] = useState([])
  const [realtimeVersion, setRealtimeVersion] = useState(0)

  useRealtimeRefresh(
    () => setRealtimeVersion((version) => version + 1),
    "catalog:changed",
  )

  useEffect(() => {
  const fetchProducts = async () => {
    try {
      const pizzaRes = await api.get("/products?category=pizza") 
      setPizzaProducts(pizzaRes.data.data)

      const chickenRes = await api.get("/products?category=chickenvibe")
      setChickenVibeProducts(chickenRes.data.data)

      const pastaRes = await api.get("/products?category=pasta")
      setPastaProducts(pastaRes.data.data)

      const bakedRes = await api.get("/products?category=baked")
      setBakedProducts(bakedRes.data.data)

      const appetizerRes = await api.get("/products?category=appetizer")
      setAppetizerProducts(appetizerRes.data.data)

      const saladRes = await api.get("/products?category=salad")
      setSaladProducts(saladRes.data.data)

      const drinkRes = await api.get("/products?category=drink")
      setDrinkProducts(drinkRes.data.data)

    } catch (error) {
      console.error(error)
    }
  }

  fetchProducts()
}, [realtimeVersion])

  return (
    <>
     <ProductList
      title="Pizza"
      products={pizzaProducts}
      slug="pizza"
    />

    <ProductList
      title="Gà Vibe"
      products={chickenVibeProducts}
      slug="chickenvibe"
    />

    <ProductList
      title="Mì Ý"
      products={pastaProducts}
      slug="pasta"
    />

    <ProductList
      title="Nui bỏ lò"
      products={bakedProducts}
      slug="baked"
    />

    <ProductList
      title="Khai vị"
      products={appetizerProducts}
      slug="appetizer"
    />

    <ProductList
      title="Salad"
      products={saladProducts}
      slug="salad"
    />

    <ProductList
      title="Thức uống"
      products={drinkProducts}
      slug="drink"
    />
    </>
  )
}