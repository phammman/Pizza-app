import { useEffect } from "react";
import { Routes, Route, BrowserRouter } from "react-router-dom";
import Home from "./pages/Home";
import Drink from "./pages/Drink";
import Layout from "./components/Layout";
import Promotion from "./pages/Promotion";
import Pizza from "./pages/Pizza";
import ChickenVibe from "./pages/ChickenVibe";
import Baked from "./pages/Baked";
import Pasta from "./pages/Pasta";
import Appetizer from "./pages/Appetizer";
import Salad from "./pages/Salad";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ShoppingCart from "./pages/ShoppingCart";
import Checkout from "./pages/Checkout";
import MyOrders from "./pages/MyOrders";
import ProductDetail from "./pages/ProductDetail";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import Profile from "./components/Profile";
import ForgotPassword from "./pages/ForgotPassword";
import OrderResult from "./pages/OrderResult";
import socket from "./services/socket"; //  thêm import


import {
  FaClock,
  FaCheckCircle,
  FaTruck,
  FaBoxOpen,
  FaTimesCircle,
  FaChevronDown,
  FaChevronUp,
  FaEdit,
  FaTrash,
  FaMapMarkerAlt,
  FaPhone,
  FaUser,
  FaMoneyBillWave,
  FaStickyNote,
  FaBox,
} from "react-icons/fa";


function App() {
  // =========================
  // STATUS CONFIG
  // =========================
  const STATUS_CONFIG = {
  
    pending: {
      text: "Chờ xác nhận",
      color: "#f59e0b",
      bg: "#fef3c7",
      icon: <FaClock />,
    },
  
    confirmed: {
      text: "Đã xác nhận",
      color: "#3b82f6",
      bg: "#dbeafe",
      icon: <FaCheckCircle />,
    },
  
    shipping: {
      text: "Đang giao",
      color: "#8b5cf6",
      bg: "#ede9fe",
      icon: <FaTruck />,
    },
  
    done: {
      text: "Hoàn thành",
      color: "#10b981",
      bg: "#d1fae5",
      icon: <FaBoxOpen />,
    },
  
    cancelled: {
      text: "Đã hủy",
      color: "#ef4444",
      bg: "#fee2e2",
      icon: <FaTimesCircle />,
    },
  
  };
  // THÊM: lắng nghe thông báo đơn hàng ở mọi trang
 useEffect(() => {
  const handleStatusUpdate = (data) => {
    const statusText = STATUS_CONFIG[data.status]?.text || data.status;
    toast.info(`Đơn hàng #${data.orderId.slice(-7)} → ${statusText}`);
  };

  const handleInfoUpdate = (order) => {
    toast.info(`Đơn hàng #${order._id.slice(-7)} vừa được cập nhật thông tin`);
  };

  socket.on("order_status_updated", handleStatusUpdate);
  socket.on("order_info_updated", handleInfoUpdate);

  return () => {
    socket.off("order_status_updated", handleStatusUpdate);
    socket.off("order_info_updated", handleInfoUpdate);
  };
  }, []);

  return (
    <>
    <ToastContainer position="top-right" autoClose={2000} theme="light"/>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/promotion" element={<Promotion />} />   
          <Route path="/pizza" element={<Pizza />} />   
          <Route path="/chickenvibe" element={<ChickenVibe />} />   
          <Route path="/baked" element={<Baked />} />   
          <Route path="/pasta" element={<Pasta />} />   
          <Route path="/appetizer" element={<Appetizer />} />   
          <Route path="/salad" element={<Salad />} />        
          <Route path="/drink" element={<Drink />} />        
          <Route path="/login" element={<Login />} />        
          <Route path="/register" element={<Register />} />        
          <Route path="/shoppingcart" element={<ShoppingCart />} />       
          <Route path="/checkout" element={<Checkout />} /> 
          <Route path="/order-result" element={<OrderResult />} />
          <Route path="/my-orders" element={<MyOrders />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
      </Routes>
      </>
  );
}

export default App;
