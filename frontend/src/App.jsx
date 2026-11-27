import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom"
import { Toaster, toast } from "react-hot-toast"
import { useEffect } from "react"
import ProtectedRoute from "./components/ProtectedRoute"

// Auth pages
import Login from "./pages/auth/LoginPage"
import CustomerRegister from "./pages/auth/CustomerRegisterPage"
import DistributorLogin from "./pages/auth/DistributorLoginPage"

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard"
import AdminProducts from "./pages/admin/AdminProducts"
import AdminDistributorOrders from "./pages/admin/AdminDistributorOrders"
import AdminCustomerOrders from "./pages/admin/AdminCustomerOrders"
import AdminInventory from "./pages/admin/AdminInventory"
import AdminDistributors from "./pages/admin/AdminDistributors"
import AdminCustomers from "./pages/admin/AdminCustomers"
import AdminAnalytics from "./pages/admin/AdminAnalytics"

// Distributor pages
import DistributorDashboard from "./pages/distributor/DistributorDashboard"
import DistributorHome from "./pages/distributor/DistributorHome"
import CatalogTab from "./pages/distributor/CatalogTab"
import CartTab from "./pages/distributor/CartTab"
import OrdersTab from "./pages/distributor/OrdersTab"
import ProfileTab from "./pages/distributor/ProfileTab"
import ProductDetail from "./pages/distributor/ProductDetail"
import ContactTab from "./pages/distributor/ContactTab"

// Customer pages — public storefront + protected account pages
import CustomerProductDetail from "./pages/customer/ProductDetail"
import CustomerHome from "./pages/customer/CustomerHome"

import NotFound from "./pages/NotFound"

function SessionMessageListener() {
  useEffect(() => {
    const msg = sessionStorage.getItem("session_message")
    if (msg) {
      toast.error(msg, { id: "session-msg" })
      sessionStorage.removeItem("session_message")
    }
  }, [])
  return null
}

function App() {
  return (
    <BrowserRouter>
      <Toaster position="top-right" />
      <SessionMessageListener />
      <Routes>
        {/* ── Customer Unified Storefront & Portal ── */}
        <Route path="/" element={<CustomerHome />} />
        <Route path="/customer/cart" element={<CustomerHome />} />
        <Route path="/customer/orders" element={<CustomerHome />} />
        <Route path="/customer/profile" element={<CustomerHome />} />
        <Route path="/customer/about" element={<CustomerHome />} />
        <Route path="/customer/contact" element={<CustomerHome />} />
        <Route path="/customer/product/:id" element={<CustomerProductDetail />} />

        {/* ── Auth Routes ── */}
        <Route path="/login" element={<Login />} />
        <Route path="/distributor/login" element={<DistributorLogin />} />
        <Route path="/customer/register" element={<CustomerRegister />} />

        {/* ── Admin Routes ── */}
        <Route path="/admin/dashboard" element={<ProtectedRoute role="admin"><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/products" element={<ProtectedRoute role="admin"><AdminProducts /></ProtectedRoute>} />
        <Route path="/admin/distributor-orders" element={<ProtectedRoute role="admin"><AdminDistributorOrders /></ProtectedRoute>} />
        <Route path="/admin/customer-orders" element={<ProtectedRoute role="admin"><AdminCustomerOrders /></ProtectedRoute>} />
        <Route path="/admin/orders" element={<Navigate to="/admin/distributor-orders" replace />} />
        <Route path="/admin/inventory" element={<ProtectedRoute role="admin"><AdminInventory /></ProtectedRoute>} />
        <Route path="/admin/distributors" element={<ProtectedRoute role="admin"><AdminDistributors /></ProtectedRoute>} />
        <Route path="/admin/customers" element={<ProtectedRoute role="admin"><AdminCustomers /></ProtectedRoute>} />
        <Route path="/admin/analytics" element={<ProtectedRoute role="admin"><AdminAnalytics /></ProtectedRoute>} />

        {/* ── Distributor Routes ── */}
        <Route path="/distributor" element={<ProtectedRoute role="distributor"><DistributorDashboard /></ProtectedRoute>}>
          <Route index element={<Navigate to="home" replace />} />
          <Route path="home" element={<DistributorHome />} />
          <Route path="catalog" element={<CatalogTab />} />
          <Route path="cart" element={<CartTab />} />
          <Route path="orders" element={<OrdersTab />} />
          <Route path="profile" element={<ProfileTab />} />
          <Route path="contact" element={<ContactTab />} />
        </Route>

        <Route path="/distributor/product/:id" element={<ProtectedRoute role="distributor"><ProductDetail /></ProtectedRoute>} />

        {/* ── Customer Redirect ── */}
        <Route path="/customer/home" element={<Navigate to="/" replace />} />

        {/* ── Redirects & Fallback ── */}
        <Route path="/distributor/dashboard" element={<Navigate to="/distributor/home" replace />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
