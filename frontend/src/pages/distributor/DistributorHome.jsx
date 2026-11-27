import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { useCartStore } from "../../store/cartStore"
import { MdShoppingCart, MdHistory, MdInventory, MdAccessTime, MdArrowForward } from "react-icons/md"
import api from "../../services/api"

const statusStyle = {
  "Approved":             { pill: "bg-green-100 text-green-700",   dot: "bg-green-500" },
  "Pending Verification": { pill: "bg-orange-100 text-orange-700", dot: "bg-orange-400 animate-pulse" },
  "Rejected":             { pill: "bg-red-100 text-red-600",       dot: "bg-red-500" },
}

export default function DistributorHome() {
  const navigate = useNavigate()
  const user = (() => { try { return JSON.parse(localStorage.getItem("user")) } catch { return null } })()
  const cart = useCartStore((s) => s.cart)
  const cartCount = cart.reduce((sum, i) => sum + i.qty, 0)
  const [products, setProducts] = useState([])
  const [orders, setOrders] = useState([])

  useEffect(() => {
    api.get("/products").then((res) => setProducts(res.data)).catch(() => {})
    api.get("/orders/mine").then((res) => setOrders(res.data)).catch(() => {})
  }, [])

  const pendingOrders  = orders.filter((o) => o.status === "Pending Verification")
  const approvedOrders = orders.filter((o) => o.status === "Approved")
  const recentOrders   = orders.slice(0, 5)

  const stats = [
    { label: "Cart Items",   value: cartCount,             icon: MdShoppingCart, color: "bg-blue-50 text-blue-600",    onClick: () => navigate("/distributor/cart") },
    { label: "Total Orders", value: orders.length,         icon: MdHistory,      color: "bg-green-50 text-green-600",  onClick: () => navigate("/distributor/orders") },
    { label: "Pending",      value: pendingOrders.length,  icon: MdAccessTime,   color: "bg-orange-50 text-orange-600",onClick: () => navigate("/distributor/orders?status=Pending Verification") },
    { label: "Approved",     value: approvedOrders.length, icon: MdInventory,    color: "bg-purple-50 text-purple-600",onClick: () => navigate("/distributor/orders?status=Approved") },
  ]

  const featuredProducts = products.slice(0, 6)

  return (
    <div>
      {/* Welcome */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.name} 👋</h1>
        <p className="text-sm text-gray-500 mt-1">{user?.area} · Here's your overview</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(({ label, value, icon: Icon, color, onClick }) => (
          <div key={label} onClick={onClick} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 cursor-pointer hover:shadow-md transition">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">{label}</span>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${color}`}>
                <Icon size={18} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
          </div>
        ))}
      </div>


      {/* Pending Orders Banner */}
      {pendingOrders.length > 0 && (
        <div
          onClick={() => navigate("/distributor/orders?status=Pending Verification")}
          className="mt-6 flex items-center justify-between bg-orange-50 border border-orange-200 rounded-xl px-5 py-4 cursor-pointer hover:bg-orange-100 transition"
        >
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            <p className="text-sm font-medium text-orange-800">
              You have {pendingOrders.length} order{pendingOrders.length > 1 ? "s" : ""} pending admin verification
            </p>
          </div>
          <MdArrowForward size={18} className="text-orange-500 shrink-0" />
        </div>
      )}
      <br />

      {/* Two-Column Dashboard Layout: Recent Orders & Featured Products (Swapped) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-8">
        
        {/* Recent Orders Panel (lg:col-span-5) */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-gray-900">Recent Orders</h2>
            {orders.length > 0 && (
              <button
                onClick={() => navigate("/distributor/orders")}
                className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 transition"
              >
                View all <MdArrowForward size={14} />
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm px-6 py-10 flex flex-col items-center text-center justify-center flex-1">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <MdHistory size={22} className="text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-700">No orders placed yet</p>
              <p className="text-xs text-gray-400 mt-1 mb-4">Browse the catalog and place your first order.</p>
              <button
                onClick={() => navigate("/distributor/catalog")}
                className="text-xs font-semibold bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition"
              >
                Browse Catalog
              </button>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden flex flex-col divide-y divide-gray-50 flex-1">
              {recentOrders.map((o) => {
                const style = statusStyle[o.status] || { pill: "bg-gray-100 text-gray-600", dot: "bg-gray-400" }
                return (
                  <div
                    key={o._id}
                    onClick={() => navigate("/distributor/orders")}
                    className="flex items-start justify-between gap-4 px-5 py-4 cursor-pointer hover:bg-gray-50 transition"
                  >
                    {/* Left */}
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${style.dot}`} />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-gray-900">
                            ₹{o.totalAmount?.toLocaleString()}
                          </p>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${style.pill}`}>
                            {o.status}
                          </span>
                        </div>
                        {o.products?.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {o.products.slice(0, 2).map((item, i) => (
                              <span key={i} className="text-[10px] bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                                {item.name} × {item.qty}
                              </span>
                            ))}
                            {o.products.length > 2 && (
                              <span className="text-[10px] bg-gray-100 text-gray-400 px-2 py-0.5 rounded-full">
                                +{o.products.length - 2} more
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right */}
                    <div className="flex items-center gap-2 shrink-0 mt-0.5">
                      <p className="text-xs text-gray-400">
                        {new Date(o.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric", month: "short",
                        })}
                      </p>
                      <MdArrowForward size={14} className="text-gray-300" />
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Featured Products Panel (lg:col-span-7) */}
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-gray-900">Featured Products</h2>
            <button onClick={() => navigate("/distributor/catalog")} className="flex items-center gap-1 text-xs font-medium text-gray-500 hover:text-gray-900 transition">
              View all <MdArrowForward size={14} />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {featuredProducts.map((p) => {
              const isLowStock   = p.stock > 0 && p.stock < 30
              const isOutOfStock = p.stock === 0
              return (
                <div
                  key={p._id}
                  onClick={() => navigate(`/distributor/product/${p._id}`)}
                  className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden cursor-pointer hover:shadow-md hover:-translate-y-0.5 transition flex flex-col h-full"
                >
                  <div className="relative bg-gray-50 h-32 overflow-hidden shrink-0">
                    <img
                      src={p.images?.[0] || p.image}
                      alt={p.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.onerror = null; e.target.src = "https://placehold.co/200x200?text=No+Image" }}
                    />
                    <span className={`absolute top-1.5 right-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                      isOutOfStock ? "bg-red-600 text-white" : isLowStock ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"
                    }`}>
                      {isOutOfStock ? "Out" : isLowStock ? `Low·${p.stock}` : `${p.stock}`}
                    </span>
                  </div>
                  <div className="p-3 flex flex-col justify-between flex-1">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-wide">{p.category}</p>
                      <p className="text-xs font-semibold text-gray-900 truncate mt-0.5">{p.name}</p>
                    </div>
                    <p className="text-sm font-bold text-gray-900 mt-2">₹{p.distributorPrice}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

      </div>

      
    </div>
  )
}
