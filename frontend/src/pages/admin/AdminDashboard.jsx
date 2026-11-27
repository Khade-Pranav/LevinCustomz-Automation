import { useEffect, useState } from "react"
import { useNavigate, Navigate } from "react-router-dom"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import { MdInventory, MdPeople, MdShoppingCart, MdPendingActions, MdArrowForward } from "react-icons/md"

const statusStyle = {
  "Approved":             "bg-green-100 text-green-700",
  "Pending Verification": "bg-orange-100 text-orange-700",
  "Pending":              "bg-orange-100 text-orange-700",
  "Rejected":             "bg-red-100 text-red-700",
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const user = (() => { try { return JSON.parse(localStorage.getItem("user")) } catch { return null } })()

  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])
  const [customerOrders, setCustomerOrders] = useState([])
  const [distributors, setDistributors] = useState([])

  useEffect(() => {
    if (!user || user.role !== "admin") return
    api.get("/products").then((r) => setProducts(r.data)).catch(() => {})
    api.get("/orders").then((r) => setOrders(r.data)).catch(() => {})
    api.get("/customer-orders").then((r) => setCustomerOrders(r.data)).catch(() => {})
    api.get("/users").then((r) => setDistributors(r.data.filter((u) => u.role === "distributor"))).catch(() => {})
  }, [user])

  if (!user || user.role !== "admin") return <Navigate to="/" replace />

  const pendingOrders = orders.filter((o) => o.status === "Pending Verification")
  const pendingCustomerOrders = customerOrders.filter((o) => o.status === "Pending")

  // Combine and sort recent orders from both channels
  const recentOrders = (() => {
    const combined = [
      ...orders.map((o) => ({ ...o, _type: "distributor", _name: o.distributorId?.name || "—", _channel: "Distributor" })),
      ...customerOrders.map((o) => ({ ...o, _type: "customer", _name: o.customerName || o.customerId?.name || "Guest Customer", _channel: "Customer" }))
    ]
    return combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5)
  })()

  // Include Low and Medium stock products
  const getStockLevel = (stock, limit) => {
    const lim = limit || 10
    if (stock <= 0)          return "Out of Stock"
    if (stock <= lim)        return "Low"
    if (stock <= lim * 2.5)  return "Medium"
    return null
  }

  const alertProducts = (() => {
    const list = []
    products.forEach((p) => {
      const limit = p.lowStockLimit || 10
      if (p.sizes && p.sizes.length > 0) {
        p.sizes.forEach((s) => {
          const level = getStockLevel(s.stock, limit)
          if (level !== null) {
            list.push({
              ...p,
              _id: `${p._id}-${s.size}`,
              name: `${p.name} (${s.size})`,
              stock: s.stock,
              _level: level,
            })
          }
        })
      } else {
        const level = getStockLevel(p.stock, limit)
        if (level !== null) {
          list.push({
            ...p,
            _level: level,
          })
        }
      }
    })
    return list.sort((a, b) => a.stock - b.stock)
  })()

  const stats = [
    { title: "Total Products",  value: products.length,      icon: MdInventory,     color: "bg-blue-50 text-blue-600",    path: "/admin/products" },
    { title: "Distributors",    value: distributors.length,  icon: MdPeople,        color: "bg-purple-50 text-purple-600", path: "/admin/distributors" },
    { title: "Total Orders",    value: orders.length + customerOrders.length,        icon: MdShoppingCart,  color: "bg-green-50 text-green-600",   path: "/admin/distributor-orders" },
    { title: "Pending Orders",  value: pendingOrders.length + pendingCustomerOrders.length, icon: MdPendingActions,color: "bg-orange-50 text-orange-600", path: pendingOrders.length > 0 ? "/admin/distributor-orders" : "/admin/customer-orders" },
  ]


  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">

        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Welcome back, {user?.name}</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {stats.map(({ title, value, icon: Icon, color, path }) => (
            <div
              key={title}
              onClick={() => navigate(path)}
              className="bg-white rounded-xl p-5 shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500">{title}</span>
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
                  <Icon size={18} />
                </div>
              </div>
              <p className="text-3xl font-bold text-gray-900">{value}</p>
            </div>
          ))}
        </div>
 
        {/* Pending Orders Banners */}
        {(pendingOrders.length > 0 || pendingCustomerOrders.length > 0) && (
          <div className="space-y-3 mb-8">
            {pendingOrders.length > 0 && (
              <div
                onClick={() => navigate("/admin/distributor-orders")}
                className="flex items-center justify-between bg-orange-50 border border-orange-200 rounded-xl px-5 py-4 cursor-pointer hover:bg-orange-100 transition animate-fadeIn shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
                  <p className="text-sm font-medium text-orange-800">
                    You have {pendingOrders.length} distributor order{pendingOrders.length !== 1 ? "s" : ""} pending verification
                  </p>
                </div>
                <MdArrowForward size={18} className="text-orange-500 shrink-0" />
              </div>
            )}
            {pendingCustomerOrders.length > 0 && (
              <div
                onClick={() => navigate("/admin/customer-orders")}
                className="flex items-center justify-between bg-orange-50 border border-orange-200 rounded-xl px-5 py-4 cursor-pointer hover:bg-orange-100 transition animate-fadeIn shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
                  <p className="text-sm font-medium text-orange-800">
                    You have {pendingCustomerOrders.length} customer order{pendingCustomerOrders.length !== 1 ? "s" : ""} pending verification
                  </p>
                </div>
                <MdArrowForward size={18} className="text-orange-500 shrink-0" />
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Recent Orders */}
          <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-base font-semibold text-gray-900 mb-4">Recent Orders</h2>
            {recentOrders.length === 0 ? (
              <p className="text-sm text-gray-400">No orders yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-400 border-b border-gray-100">
                    <th className="pb-3 font-medium">Client</th>
                    <th className="pb-3 font-medium">Channel</th>
                    <th className="pb-3 font-medium">Amount</th>
                    <th className="pb-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr
                      key={order._id}
                      onClick={() => navigate(order._type === "distributor" ? "/admin/distributor-orders" : "/admin/customer-orders")}
                      className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition cursor-pointer"
                    >
                      <td className="py-3 font-medium text-gray-800 truncate max-w-40">{order._name}</td>
                      <td className="py-3">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          order._type === "distributor" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"
                        }`}>
                          {order._channel}
                        </span>
                      </td>
                      <td className="py-3 text-gray-700 font-bold">₹{order.totalAmount?.toLocaleString()}</td>
                      <td className="py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${statusStyle[order.status] || "bg-gray-100 text-gray-600"}`}>
                          {order.status === "Pending Verification" ? "Pending" : order.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h2 className="text-base font-semibold text-gray-900 mb-4">
              Stock Alerts
              <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-medium ${
                alertProducts.length === 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
              }`}>
                {alertProducts.length}
              </span>
            </h2>
            <div className="space-y-3">
              {alertProducts.length === 0 ? (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 rounded-lg px-3 py-2.5 mt-1">
                  <span className="text-base">✓</span>
                  <p className="text-sm font-medium">All products are well stocked.</p>
                </div>
              ) : (
                alertProducts.map((p) => {
                  const badgeStyle =
                    p._level === "Out of Stock" ? "bg-red-100 text-red-600" :
                    p._level === "Low"          ? "bg-orange-100 text-orange-600" :
                                                  "bg-yellow-100 text-yellow-700"
                  return (
                    <div key={p._id} className="flex items-center gap-3">
                      {(p.images?.[0] || p.image) && <img src={p.images?.[0] || p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover bg-gray-100 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{p.name}</p>
                        <p className="text-xs text-gray-400">{p.category}</p>
                      </div>
                      <div className="flex flex-col items-end gap-0.5">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badgeStyle}`}>
                          {p._level}
                        </span>
                        <span className="text-xs text-gray-400">{p.stock} left</span>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

        </div>
        </div>

        {/* ── Footer ── */}
        <footer className="border-t border-gray-100 bg-white px-8 py-4 shrink-0">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400">
              © {new Date().getFullYear()} <span className="font-semibold text-gray-500">Levin Customz</span>. All rights reserved.
            </p>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">Admin Portal</span>
          </div>
        </footer>
      </main>
    </div>
  )
}
