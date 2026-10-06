import './App.css'
import { useEffect } from "react";
import Topbar from './components/AdminLayout'
import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminLayout from './components/AdminLayout';
import RequireRole from './components/RequireRole';
import Report from './pages/Report';
import Dashboard from './pages/Dashboard';
import Products from './pages/products/Products';
import Promotion from './pages/Promotion';
import Account from './pages/Account';
import Staff from './pages/staff/Staff';
import AddProduct from './pages/products/AddProduct';
import EditProduct from './pages/products/EditProduct';
import AddStaff from './pages/staff/AddStaff';
import EditStaff from './pages/staff/EditStaff';
import Permissions from './pages/Permissions';
import MoreAccount from './pages/Account';
import Pos from './pages/pos/Pos';
import AddPromotion from './pages/AddPromotion';
import EditPromotion from './pages/EditPromotion';
import Inventory from "./pages/inventory/Inventory";
import Setting from './pages/pos/Setting';
import PosLayout from './components/PosLayout';
import OrderSearch from './pages/pos/OrderSearch';
import CashBook from './pages/pos/Cashbook';
// import Orders from "./pages/Orders/Orders";
import Orders from './pages/orders/Orders';
import OrderDetail from "./pages/orders/OrderDetail";
import DeliverySettings from "./pages/DeliverySettings";
import ReceiptForm from './pages/inventory/ReceiptForm';
import { ToastContainer } from "react-toastify";           
import "react-toastify/dist/ReactToastify.css";           

function App() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    if (token) {
      localStorage.setItem("token", token);
      window.history.replaceState({}, document.title, "/");
    }
  }, []);

  return (
    <>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AdminLayout/>}>
            <Route index element={<Dashboard/>}/>
            <Route path="/products" element={<Products/>}/>
            <Route path="/promotion" element={<Promotion/>}/>
            <Route path="/report" element={<Report/>}/>
            <Route path="/inventory" element={<Inventory/>}/>
            <Route path="/inventory/receipts/new" element={<ReceiptForm/>}/>
            <Route path="/inventory/receipts/:id/edit" element={<ReceiptForm/>}/>
            <Route path="/orders" element={<Orders/>}/>

            <Route path="/staff" element={
              <RequireRole roles={["admin","manager"]}><Staff/></RequireRole>
            }/>
            <Route path="/addStaff" element={
              <RequireRole roles={["admin","manager"]}><AddStaff/></RequireRole>
            }/>
            <Route path="/editStaff/:id" element={
              <RequireRole roles={["admin","manager"]}><EditStaff/></RequireRole>
            }/>
            <Route path="/permissions" element={
              <RequireRole roles={["admin"]}><Permissions/></RequireRole>
            }/>
            <Route path="/account" element={
              <RequireRole roles={["admin"]}><Account/></RequireRole>
            }/>

            <Route path="/addProducts" element={
              <RequireRole roles={["admin","manager"]}><AddProduct/></RequireRole>
            }/>
            <Route path="/moreAccount" element={<MoreAccount/>}/>
            <Route path="/addPromotion" element={<RequireRole roles={["admin","manager"]}><AddPromotion/></RequireRole>} />
            <Route path="/editPromotion/:id" element={<RequireRole roles={["admin","manager"]}><EditPromotion/></RequireRole>} />
            <Route path="/editProduct/:id" element={<RequireRole roles={["admin","manager"]}><EditProduct/></RequireRole>} />
            <Route path="/admin/orders/:id" element={<OrderDetail />}/>
            <Route path="/delivery-settings" element={
              <RequireRole roles={["admin"]}><DeliverySettings /></RequireRole>
            }/>
          </Route>

          <Route path="/pos" element={<PosLayout />}>
            <Route index element={<Pos />} />
            <Route path="setting" element={<Setting />} />
            <Route path="orderSearch" element={<OrderSearch />} />
            <Route path="cashBook" element={<CashBook />} />
          </Route>
        </Routes>

        <ToastContainer position="top-right" autoClose={3000} />  {/* ✅ thêm */}
      </BrowserRouter>
    </>
  )
}

export default App