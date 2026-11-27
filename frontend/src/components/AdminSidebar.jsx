import { useState, useEffect } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import {
  MdDashboard, MdInventory, MdShoppingCart,
  MdWarehouse, MdPeople, MdBarChart, MdLogout,
  MdPeopleOutline,
} from "react-icons/md"
import toast from "react-hot-toast"
import api from "../services/api"
import { useCartStore } from "../store/cartStore"
import AdminNotificationCenter from "./AdminNotificationCenter"

const NAV_ITEMS = [
  { label: "Dashboard", icon: MdDashboard, path: "/admin/dashboard" },
  { label: "Products", icon: MdInventory, path: "/admin/products" },
  { label: "Distributor Orders", icon: MdShoppingCart, path: "/admin/distributor-orders", badge: "pendingDistOrders" },
  { label: "Customer Orders", icon: MdShoppingCart, path: "/admin/customer-orders", badge: "pendingCustOrders" },
  { label: "Inventory", icon: MdWarehouse, path: "/admin/inventory" },
  { label: "Distributors", icon: MdPeople, path: "/admin/distributors" },
  { label: "Customers", icon: MdPeopleOutline, path: "/admin/customers" },
  { label: "Analytics", icon: MdBarChart, path: "/admin/analytics" },
]

export default function AdminSidebar() {
  const [expanded, setExpanded] = useState(false)
  const [pendingDistOrders, setPendingDistOrders] = useState(0)
  const [pendingCustOrders, setPendingCustOrders] = useState(0)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    const fetchPending = () => {
      Promise.all([
        api.get("/orders").catch(() => ({ data: [] })),
        api.get("/customer-orders").catch(() => ({ data: [] }))
      ])
        .then(([ordersRes, custOrdersRes]) => {
          const distCount = (ordersRes.data || []).filter((o) => o.status === "Pending Verification").length
          const custCount = (custOrdersRes.data || []).filter((o) => o.status === "Pending").length
          setPendingDistOrders(distCount)
          setPendingCustOrders(custCount)
        })
        .catch(() => { })
    }
    fetchPending()
    // Refresh every 30 seconds to catch new orders
    const interval = setInterval(fetchPending, 30000)
    return () => clearInterval(interval)
  }, [])

  const badges = { pendingDistOrders, pendingCustOrders }

  const handleLogout = async () => {
    try {
      await api.delete("/notifications")
    } catch (err) {
      console.error("Failed to clear notifications on backend", err)
    }
    localStorage.removeItem("user")
    localStorage.removeItem("token")
    localStorage.removeItem("adminNotifications")
    localStorage.removeItem("adminLastSeenTime")
    localStorage.removeItem("adminLoginTime")
    useCartStore.getState().reset()
    toast.success("Logged out successfully")
    navigate("/")
  }

  return (
    <div
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className={`h-screen bg-gray-900 text-white flex flex-col py-6 transition-all duration-300 shrink-0 ${expanded ? "w-52" : "w-16"}`}
    >
      {/* Logo */}
      <div className="flex items-center px-4 mb-8 overflow-hidden">
        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0">
          <span className="text-gray-900 font-bold text-sm">L</span>
        </div>
        {expanded && <span className="ml-3 font-semibold text-sm whitespace-nowrap">Levin Customz</span>}
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-1 px-2">
        {NAV_ITEMS.map(({ label, icon: Icon, path, badge }) => {
          const active = location.pathname === path
          const badgeCount = badge ? badges[badge] : 0
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={`relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all w-full text-left ${active ? "bg-white text-gray-900" : "text-gray-400 hover:bg-gray-800 hover:text-white"
                }`}
            >
              <span className="relative shrink-0">
                <Icon size={20} />
                {/* Badge dot when collapsed */}
                {!expanded && badgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-orange-400 rounded-full" />
                )}
              </span>
              {expanded && <span className="text-sm font-medium whitespace-nowrap flex-1">{label}</span>}
              {/* Badge count when expanded */}
              {expanded && badgeCount > 0 && (
                <span className="ml-auto text-xs font-bold bg-orange-400 text-white px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                  {badgeCount}
                </span>
              )}
            </button>
          )
        })}
      </nav>

      {/* Logout */}
      <div className="px-2">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-all w-full"
        >
          <MdLogout size={20} className="shrink-0" />
          {expanded && <span className="text-sm font-medium whitespace-nowrap">Logout</span>}
        </button>
      </div>

      {/* Floating Notification Bell in Top Right Corner */}
      <div className="fixed top-6 right-8 z-40">
        <AdminNotificationCenter />
      </div>
    </div>
  )
}

