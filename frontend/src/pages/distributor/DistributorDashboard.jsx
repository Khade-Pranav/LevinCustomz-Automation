import { useEffect, useState, useRef } from "react"
import { Outlet, useLocation, useNavigate, Navigate } from "react-router-dom"
import DistributorSidebar from "../../components/DistributorSidebar"
import { useCartStore } from "../../store/cartStore"
import api from "../../services/api"
import {
  MdNotifications, MdNotificationsActive, MdCheckCircle,
  MdCancel, MdAccessTime, MdInfo, MdWarning, MdPhone, MdEmail
} from "react-icons/md"

const titles = {
  "/distributor/home": "Dashboard",
  "/distributor/catalog": "Product Catalog",
  "/distributor/cart": "Cart",
  "/distributor/orders": "My Orders",
  "/distributor/customer-orders": "Customer Orders",
  "/distributor/customers": "My Customers",
  "/distributor/profile": "My Profile",
  "/distributor/contact": "Contact Us",
}

// ── NotificationCenter Component ─────────────────────────────────────────────
function NotificationCenter() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("distributorNotifications") || "[]")
    } catch {
      return []
    }
  })
  const [isOpen, setIsOpen] = useState(false)
  const [lastSeenTime, setLastSeenTime] = useState(() => {
    return Number(localStorage.getItem("lastSeenTime") || 0)
  })
  const [loginTime] = useState(() => {
    let t = localStorage.getItem("distributorLoginTime")
    if (!t) {
      t = String(Date.now())
      localStorage.setItem("distributorLoginTime", t)
    }
    return Number(t)
  })
  const bellRef = useRef(null)

  const loadNotifications = async () => {
    try {
      const [prodRes, orderRes, notificationsRes] = await Promise.all([
        api.get("/products"),
        api.get("/orders/mine"),
        api.get("/notifications").catch(() => ({ data: [] }))
      ])

      const list = []

      // 0. Custom offline notifications from database
      const customNotifications = notificationsRes?.data || []
      customNotifications.forEach((n) => {
        list.push({
          id: `custom-${n._id}`,
          type: n.type || "info",
          title: n.title || "Alert",
          message: n.message,
          time: new Date(n.createdAt),
          path: n.path
        })
      })

      // 1. Pending verification warning (Requirement f)
      const pending = orderRes.data.filter(o => o.status === "Pending Verification")
      if (pending.length > 0) {
        list.push({
          id: "pending-verification",
          type: "warning",
          title: "Previous Order Pending",
          message: `Attention: You have ${pending.length} order(s) awaiting verification.`,
          time: new Date(pending[0].createdAt),
          path: "/distributor/orders"
        })
      }

      // 2. Order status updates (Requirements b, c, d)
      orderRes.data.forEach(o => {
        // Order submitted (Requirement b)
        list.push({
          id: `placed-${o._id}`,
          type: "info",
          title: "Order Placed Successfully",
          message: `Your order for ₹${o.totalAmount.toLocaleString()} was submitted successfully.`,
          time: new Date(o.createdAt),
          path: "/distributor/orders"
        })

        // Order approved (Requirement c)
        if (o.status === "Approved") {
          list.push({
            id: `approved-${o._id}`,
            type: "success",
            title: "Order Approved",
            message: `Congrats! Order # ${o.chequeNumber || o._id.slice(-6)} has been verified & approved.`,
            time: new Date(o.updatedAt || o.createdAt),
            path: "/distributor/orders"
          })
        }

        // Order rejected (Requirement d)
        if (o.status === "Rejected") {
          list.push({
            id: `rejected-${o._id}`,
            type: "error",
            title: "Order Rejected",
            message: `Alert: Order # ${o.chequeNumber || o._id.slice(-6)} has been rejected.`,
            time: new Date(o.updatedAt || o.createdAt),
            path: "/distributor/orders"
          })
        }
      })

      // 3. Stock unavailable alert (Requirement e)
      prodRes.data.forEach(p => {
        if (p.stock === 0) {
          list.push({
            id: `stock-${p._id}`,
            type: "error",
            title: "Stock Unavailable",
            message: `Product Alert: "${p.name}" is currently out of stock.`,
            time: new Date(p.updatedAt || p.createdAt),
            path: `/distributor/product/${p._id}`
          })
        }
      })

      // Sort notifications by date/time descending
      list.sort((a, b) => b.time - a.time)

      // Filter to only include notifications created after the distributor login time (or custom offline notifications)
      const filteredList = list.filter(n => n.id.startsWith("custom-") || new Date(n.time).getTime() > loginTime)

      setNotifications(filteredList)
      localStorage.setItem("distributorNotifications", JSON.stringify(filteredList))
    } catch (err) {
      console.warn("Failed to load notifications:", err)
    }
  }

  useEffect(() => {
    api.post("/notifications/online").catch(() => {})
    loadNotifications()
    const interval = setInterval(loadNotifications, 15000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) {
        setIsOpen(false)
      }
    }
    window.addEventListener("click", handler)
    return () => window.removeEventListener("click", handler)
  }, [])

  const handleBellClick = () => {
    if (!isOpen) {
      const now = Date.now()
      setLastSeenTime(now)
      localStorage.setItem("lastSeenTime", now)
    }
    setIsOpen(!isOpen)
  }

  const handleNotificationClick = (n) => {
    setIsOpen(false)
    if (n.path) {
      navigate(n.path)
    }
  }

  // Filter count of strictly new/unread notifications
  const unreadCount = notifications.filter(
    n => new Date(n.time).getTime() > lastSeenTime
  ).length

  return (
    <div className="relative shrink-0 mt-1" ref={bellRef}>
      <button
        onClick={handleBellClick}
        className={`p-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 transition relative flex items-center justify-center ${isOpen ? "ring-2 ring-gray-900 border-transparent" : ""
          }`}
      >
        {unreadCount > 0 ? (
          <MdNotificationsActive size={20} className="text-gray-900 animate-swing" />
        ) : (
          <MdNotifications size={20} className="text-gray-400" />
        )}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[9px] w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold shadow-sm animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 py-3 z-50 animate-fadeIn overflow-hidden">
          <div className="flex items-center justify-between px-4 pb-2 border-b border-gray-50">
            <span className="text-xs font-bold text-gray-900">Notifications</span>
            {unreadCount > 0 && (
              <span className="text-[9px] font-extrabold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">
                {unreadCount} New
              </span>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-50">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                <div className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center mb-2">
                  <MdNotifications size={20} className="text-gray-300" />
                </div>
                <p className="text-xs font-semibold text-gray-500">All quiet here</p>
                <p className="text-[10px] text-gray-400 mt-0.5">No notifications or warnings found.</p>
              </div>
            ) : (
              notifications.map((n) => {
                const Icon =
                  n.type === "success" ? MdCheckCircle :
                    n.type === "error" ? MdCancel :
                      n.type === "warning" ? MdWarning : MdInfo
                const color =
                  n.type === "success" ? "bg-green-50 text-green-600" :
                    n.type === "error" ? "bg-red-50 text-red-500" :
                      n.type === "warning" ? "bg-orange-50 text-orange-500" : "bg-blue-50 text-blue-500"

                const isUnread = new Date(n.time).getTime() > lastSeenTime

                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={`p-3.5 flex items-start gap-3 hover:bg-gray-50 transition cursor-pointer relative ${isUnread ? "bg-blue-50/20" : ""
                      }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${color}`}>
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-gray-900 leading-tight flex items-center gap-1.5">
                        {n.title}
                        {isUnread && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block shrink-0 animate-pulse" />
                        )}
                      </p>
                      <p className="text-[10px] text-gray-500 mt-0.5 leading-normal">{n.message}</p>
                      <p className="text-[9px] text-gray-400 mt-1.5 flex items-center gap-1">
                        <MdAccessTime size={10} />
                        {new Date(n.time).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {new Date(n.time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes swing {
          0%, 100% { transform: rotate(0deg); }
          20% { transform: rotate(15deg); }
          40% { transform: rotate(-10deg); }
          60% { transform: rotate(5deg); }
          80% { transform: rotate(-5deg); }
        }
        .animate-swing { animation: swing 1.2s ease-in-out infinite alternate; }
      `}</style>
    </div>
  )
}

// ── safe localStorage helper ─────────────────────────────────────────────────
const getUser = () => {
  try { return JSON.parse(localStorage.getItem("user")) } catch { return null }
}

// ── Main Dashboard Layout ────────────────────────────────────────────────────
export default function DistributorDashboard() {
  const location = useLocation()
  const user = getUser()
  const hydrate = useCartStore((s) => s.hydrate)

  useEffect(() => { hydrate() }, [hydrate])

  if (!user || user.role !== "distributor") {
    return <Navigate to="/" replace />
  }

  const title = titles[location.pathname] || "Dashboard"

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <DistributorSidebar />

      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
          <div className="flex items-start justify-between mb-8">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
              <p className="text-sm text-gray-500 mt-1">{user.name} · {user.area}</p>
            </div>
            <NotificationCenter />
          </div>
          <Outlet />
        </div>

        {/* ── Footer ── */}
        <footer className="border-t border-gray-100 bg-white px-8 py-4 shrink-0">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 text-xs text-gray-400">
              <p>
                © {new Date().getFullYear()} <span className="font-semibold text-gray-600">Levin Customz</span>. All rights reserved.
              </p>
              <div className="flex items-center gap-4 text-[11px]">
                <span className="flex items-center gap-1"><MdPhone size={12} className="text-indigo-500" /> +91 98765 43210</span>
                <span className="flex items-center gap-1"><MdEmail size={12} className="text-indigo-500" /> support@levincustomz.com</span>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">Distributor Portal</span>
          </div>
        </footer>
      </main>
    </div>
  )
}
