import { useState, useEffect, useRef } from "react"
import { useNavigate } from "react-router-dom"
import api from "../services/api"
import {
  MdNotifications, MdNotificationsActive, MdCheckCircle,
  MdCancel, MdAccessTime, MdInfo, MdWarning,
} from "react-icons/md"

export default function AdminNotificationCenter() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("adminNotifications") || "[]")
    } catch {
      return []
    }
  })
  const [isOpen, setIsOpen] = useState(false)
  const [lastSeenTime, setLastSeenTime] = useState(() => {
    return Number(localStorage.getItem("adminLastSeenTime") || 0)
  })
  const [loginTime] = useState(() => {
    let t = localStorage.getItem("adminLoginTime")
    if (!t) {
      t = String(Date.now())
      localStorage.setItem("adminLoginTime", t)
    }
    return Number(t)
  })
  const bellRef = useRef(null)

  const loadNotifications = async () => {
    try {
      const [ordersRes, custOrdersRes, productsRes, notificationsRes] = await Promise.all([
        api.get("/orders").catch(() => ({ data: [] })),
        api.get("/customer-orders").catch(() => ({ data: [] })),
        api.get("/products").catch(() => ({ data: [] })),
        api.get("/notifications").catch(() => ({ data: [] })),
      ])

      const list = []
      const orders = ordersRes.data || []
      const custOrders = custOrdersRes.data || []
      const products = productsRes.data || []
      const customNotifications = notificationsRes.data || []

      // 0. Custom notifications from database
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

      // 1. Online payment alerts (highest priority)
      orders.filter(o => o.paymentMode === "online" && o.status === "Pending Verification").forEach(o => {
        list.push({
          id: `online-dist-${o._id}`,
          type: "warning",
          title: "Online Payment Received",
          message: `Distributor "${o.distributorId?.name || "Unknown"}" paid ₹${o.totalAmount?.toLocaleString()} via Online/QR. Verify and approve.`,
          time: new Date(o.createdAt),
          path: "/admin/distributor-orders"
        })
      })

      custOrders.filter(o => o.paymentMode === "online" && o.status === "Pending").forEach(o => {
        list.push({
          id: `online-cust-${o._id}`,
          type: "warning",
          title: "Customer Online Payment",
          message: `Customer "${o.customerName || "Unknown"}" paid ₹${o.totalAmount?.toLocaleString()} via Online/QR. Verify and approve.`,
          time: new Date(o.createdAt),
          path: "/admin/customer-orders"
        })
      })

      // 2. New distributor orders (cheque)
      orders.filter(o => o.paymentMode !== "online" && o.status === "Pending Verification").forEach(o => {
        list.push({
          id: `pending-dist-${o._id}`,
          type: "info",
          title: "New Distributor Order",
          message: `Distributor "${o.distributorId?.name || "Unknown"}" placed an order for ₹${o.totalAmount?.toLocaleString()} via cheque.`,
          time: new Date(o.createdAt),
          path: "/admin/distributor-orders"
        })
      })

      // 3. New customer orders
      custOrders.filter(o => o.status === "Pending").forEach(o => {
        if (o.paymentMode !== "online") {
          list.push({
            id: `pending-cust-${o._id}`,
            type: "info",
            title: "New Customer Order",
            message: `Customer "${o.customerName || "Unknown"}" placed a retail order for ₹${o.totalAmount?.toLocaleString()}.`,
            time: new Date(o.createdAt),
            path: "/admin/customer-orders"
          })
        }
      })

      // 4. Approved orders
      orders.filter(o => o.status === "Approved").forEach(o => {
        list.push({
          id: `approved-dist-${o._id}`,
          type: "success",
          title: "Distributor Order Approved",
          message: `Order from "${o.distributorId?.name || "Unknown"}" for ₹${o.totalAmount?.toLocaleString()} was approved.`,
          time: new Date(o.updatedAt || o.createdAt),
          path: "/admin/distributor-orders"
        })
      })

      custOrders.filter(o => o.status === "Approved").forEach(o => {
        list.push({
          id: `approved-cust-${o._id}`,
          type: "success",
          title: "Customer Order Approved",
          message: `Order from "${o.customerName || "Unknown"}" for ₹${o.totalAmount?.toLocaleString()} was approved.`,
          time: new Date(o.updatedAt || o.createdAt),
          path: "/admin/customer-orders"
        })
      })

      // 5. Low stock alerts (per size if sizes exist)
      products.forEach(p => {
        const limit = p.lowStockLimit || 10
        if (p.sizes && p.sizes.length > 0) {
          p.sizes.forEach((s) => {
            if (s.stock <= 0) {
              list.push({
                id: `outofstock-${p._id}-${s.size}`,
                type: "error",
                title: "Out of Stock",
                message: `"${p.name}" (Size: ${s.size}) is completely out of stock.`,
                time: new Date(p.updatedAt || p.createdAt),
                path: "/admin/inventory"
              })
            } else if (s.stock <= limit) {
              list.push({
                id: `lowstock-${p._id}-${s.size}`,
                type: "warning",
                title: "Low Stock Alert",
                message: `"${p.name}" (Size: ${s.size}) has only ${s.stock} units left (limit: ${limit}).`,
                time: new Date(p.updatedAt || p.createdAt),
                path: "/admin/inventory"
              })
            }
          })
        } else {
          if (p.stock <= 0) {
            list.push({
              id: `outofstock-${p._id}`,
              type: "error",
              title: "Out of Stock",
              message: `"${p.name}" is completely out of stock.`,
              time: new Date(p.updatedAt || p.createdAt),
              path: "/admin/inventory"
            })
          } else if (p.stock <= limit) {
            list.push({
              id: `lowstock-${p._id}`,
              type: "warning",
              title: "Low Stock Alert",
              message: `"${p.name}" has only ${p.stock} units left (limit: ${limit}).`,
              time: new Date(p.updatedAt || p.createdAt),
              path: "/admin/inventory"
            })
          }
        }
      })

      // Sort by time descending
      list.sort((a, b) => b.time - a.time)

      // Filter to only include notifications created after the admin login time (or database custom/offline notifications)
      const filteredList = list.filter(n => n.id.startsWith("custom-") || new Date(n.time).getTime() > loginTime)

      setNotifications(filteredList)
      localStorage.setItem("adminNotifications", JSON.stringify(filteredList))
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
      localStorage.setItem("adminLastSeenTime", now)
    }
    setIsOpen(!isOpen)
  }

  const handleNotificationClick = (n) => {
    setIsOpen(false)
    if (n.path) navigate(n.path)
  }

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
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn { animation: fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
    </div>
  )
}
