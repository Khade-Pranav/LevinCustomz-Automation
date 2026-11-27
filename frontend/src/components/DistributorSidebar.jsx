import { useState } from "react"
import { useNavigate, useLocation } from "react-router-dom"
import {
  MdDashboard, MdInventory, MdShoppingCart,
  MdHistory, MdLogout, MdPerson, MdEmail,
} from "react-icons/md"
import { useCartStore } from "../store/cartStore"
import toast from "react-hot-toast"
import api from "../services/api"

const navItems = [
  { label: "Dashboard", icon: MdDashboard, path: "/distributor/home" },
  { label: "Products", icon: MdInventory, path: "/distributor/catalog" },
  { label: "Cart", icon: MdShoppingCart, path: "/distributor/cart", showBadge: true },
  { label: "Orders", icon: MdHistory, path: "/distributor/orders" },
  { label: "My Profile", icon: MdPerson, path: "/distributor/profile" },
  { label: "Contact Us", icon: MdEmail, path: "/distributor/contact" },
]

export default function DistributorSidebar() {
  const [expanded, setExpanded] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()
  const cart = useCartStore((s) => s.cart)
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0)

  const handleLogout = async () => {
    try {
      await api.delete("/notifications")
    } catch (err) {
      console.error("Failed to clear notifications on backend", err)
    }
    localStorage.removeItem("user")
    localStorage.removeItem("token")
    // Reset Cart state and localStorage stage cache
    useCartStore.getState().reset()
    localStorage.removeItem("checkoutStep")
    localStorage.removeItem("chequeNumber")
    localStorage.removeItem("bankName")
    localStorage.removeItem("distributorNotifications")
    localStorage.removeItem("lastSeenTime")
    localStorage.removeItem("distributorLoginTime")
    toast.success("Logged out successfully")
    navigate("/")
  }

  // dedupe active path tracking is handled inside the nav render below

  return (
    <div
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className={`h-screen bg-gray-900 text-white flex flex-col py-6 transition-all duration-300 shrink-0 ${expanded ? "w-52" : "w-16"
        }`}
    >
      {/* Logo */}
      <div className="flex items-center px-4 mb-8 overflow-hidden">
        <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center shrink-0">
          <span className="text-gray-900 font-bold text-sm">L</span>
        </div>
        {expanded && (
          <span className="ml-3 font-semibold text-sm whitespace-nowrap">Levin Customz</span>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 flex flex-col gap-1 px-2">
        {(() => {
          const seen = new Set()
          return navItems.map(({ label, icon: Icon, path, showBadge }) => {
            const isFirstForPath = !seen.has(path)
            if (isFirstForPath) seen.add(path)
            const active = location.pathname === path && isFirstForPath
            return (
              <button
                key={label}
                onClick={() => navigate(path)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all w-full text-left ${active
                  ? "bg-white text-gray-900"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
                  }`}
              >
                <div className="relative shrink-0">
                  <Icon size={20} />
                  {showBadge && cartCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] w-4 h-4 rounded-full flex items-center justify-center font-bold">
                      {cartCount}
                    </span>
                  )}
                </div>
                {expanded && (
                  <span className="text-sm font-medium whitespace-nowrap">{label}</span>
                )}
              </button>
            )
          })
        })()}
      </nav>

      {/* Logout */}
      <div className="px-2">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-400 hover:bg-gray-800 hover:text-white transition-all w-full"
        >
          <MdLogout size={20} className="shrink-0" />
          {expanded && (
            <span className="text-sm font-medium whitespace-nowrap">Logout</span>
          )}
        </button>
      </div>
    </div>
  )
}

