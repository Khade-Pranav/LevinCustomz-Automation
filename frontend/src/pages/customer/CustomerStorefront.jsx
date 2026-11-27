import { useEffect, useState, useMemo } from "react"
import { useNavigate, Link } from "react-router-dom"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  MdSearch, MdClose, MdLogout, MdStorefront, MdPerson,
  MdLogin, MdPersonAdd, MdDashboard,
} from "react-icons/md"

// ── safe localStorage helper ─────────────────────────────────────────────────
const getUser = () => {
  try { return JSON.parse(localStorage.getItem("user")) } catch { return null }
}

export default function CustomerStorefront() {
  const navigate = useNavigate()
  const [user, setUser] = useState(getUser)

  // Catalog state
  const [products, setProducts] = useState([])
  const [loadingCatalog, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All")

  // Load catalog (public — no auth needed)
  useEffect(() => {
    api.get("/customers/catalog")
      .then((res) => setProducts(res.data))
      .catch(() => toast.error("Failed to load catalog"))
      .finally(() => setLoading(false))
  }, [])

  // Sync user state in case they just logged in / logged out
  useEffect(() => {
    const onStorage = () => setUser(getUser())
    window.addEventListener("storage", onStorage)
    return () => window.removeEventListener("storage", onStorage)
  }, [])

  const categories = useMemo(() =>
    ["All", ...[...new Set(products.map((p) => p.category).filter(Boolean))].sort()],
    [products])

  const filteredProducts = useMemo(() => {
    let list = [...products]
    if (category !== "All") list = list.filter((p) => p.category === category)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      )
    }
    return list
  }, [products, search, category])

  const handleLogout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    setUser(null)
    toast.success("Logged out successfully")
  }

  // Dashboard link for admin/distributor who land here
  const dashboardHref =
    user?.role === "admin" ? "/admin/dashboard" :
      user?.role === "distributor" ? "/distributor/home" :
        null

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">

      {/* ── Top Header ─────────────────────────────────────────────────────── */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">

          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shrink-0">
              <MdStorefront size={18} />
            </div>
            <div>
              <span className="text-sm font-bold text-gray-900 leading-none block">Levin Customz</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5 block">Customer Store</span>
            </div>
          </div>

          {/* Right: auth controls */}
          <div className="flex items-center gap-2">
            {!user ? (
              /* ── Guest: Login + Register ── */
              <>
                <Link
                  to="/distributor/login"
                  className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200 transition"
                >
                  <MdStorefront size={15} /> Distributor Portal
                </Link>
                <Link
                  to="/login"
                  id="nav-login-btn"
                  className="flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-xl border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition"
                >
                  <MdLogin size={15} /> Sign In
                </Link>
                <Link
                  to="/customer/register"
                  id="nav-register-btn"
                  className="flex items-center gap-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 rounded-xl transition shadow-sm"
                >
                  <MdPersonAdd size={15} /> Register
                </Link>
              </>
            ) : dashboardHref ? (
              /* ── Admin/Distributor: Go to Dashboard ── */
              <Link
                to={dashboardHref}
                id="nav-dashboard-btn"
                className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 border border-indigo-200 px-3 py-1.5 rounded-xl hover:bg-indigo-50 transition"
              >
                <MdDashboard size={15} /> Go to Dashboard
              </Link>
            ) : (
              /* ── Logged-in Customer ── */
              <>
                <div className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 bg-gray-50 border border-gray-100 px-3 py-1.5 rounded-xl font-bold">
                  <MdPerson size={14} className="text-gray-400" />
                  <span>{user.name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  id="nav-logout-btn"
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-red-600 px-3 py-1.5 rounded-xl hover:bg-red-50 transition"
                >
                  <MdLogout size={15} /> Logout
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero Banner ─────────────────────────────────────────────────────── */}
      {!user && (
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white py-14 px-6 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-pink-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-3xl mx-auto text-center z-10 relative">
            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 text-pink-300 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse" />
              Premium LED Lighting
            </span>
            <h1 className="text-3xl md:text-4xl font-extrabold mb-4 leading-tight">
              Shop Quality LED Products<br />
              <span className="text-indigo-300">at the Best Prices</span>
            </h1>
            <p className="text-indigo-300 text-sm mb-8 max-w-lg mx-auto leading-relaxed">
              Browse our full catalog of energy-efficient LED lighting. Register for free to get exclusive pricing.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link
                to="/customer/register"
                className="flex items-center gap-2 bg-white text-indigo-900 font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-indigo-50 transition shadow-sm"
              >
                <MdPersonAdd size={16} /> Create Free Account
              </Link>
              <Link
                to="/login"
                className="flex items-center gap-2 bg-white/10 border border-white/20 text-white font-bold text-sm px-5 py-2.5 rounded-xl hover:bg-white/20 transition"
              >
                <MdLogin size={16} /> Sign In
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Catalog ─────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">

        {/* Greeting for logged-in customer */}
        {user && user.role === "customer" && (
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-gray-900">Welcome back, {user.name}! 👋</h2>
            <p className="text-sm text-gray-500 mt-1">Browse our products. All prices are your exclusive customer rates.</p>
          </div>
        )}

        {/* Search + Category filters */}
        <div className="flex flex-wrap gap-3 mb-6 items-center">
          <div className="relative flex-1 min-w-60">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search products…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition bg-white shadow-sm"
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <MdClose size={14} />
              </button>
            )}
          </div>

          {/* Category pills */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${category === cat
                  ? "bg-indigo-600 text-white border-transparent shadow-sm"
                  : "bg-white border-gray-200 text-gray-600 hover:border-indigo-400"
                  }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-gray-400 mb-4">{filteredProducts.length} product{filteredProducts.length !== 1 ? "s" : ""} found</p>

        {/* Product Grid */}
        {loadingCatalog ? (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse">
                <div className="w-full h-36 bg-gray-100 rounded-xl mb-3" />
                <div className="h-3 bg-gray-100 rounded w-3/4 mb-2" />
                <div className="h-2.5 bg-gray-50 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center bg-white rounded-3xl border border-gray-100 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
              <MdStorefront size={28} className="text-gray-400" />
            </div>
            <p className="text-sm font-semibold text-gray-700">No products found</p>
            <button onClick={() => { setSearch(""); setCategory("All") }} className="mt-3 text-xs text-indigo-600 hover:underline">
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredProducts.map((p) => (
              <div
                key={p._id}
                onClick={() => navigate(`/customer/product/${p._id}`)}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-indigo-200 transition flex flex-col overflow-hidden group cursor-pointer"
              >
                {/* Product image */}
                <div className="w-full h-40 bg-gray-50 flex items-center justify-center overflow-hidden">
                  {(p.images?.[0] || p.image)
                    ? <img src={p.images?.[0] || p.image} alt={p.name} className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300" />
                    : <div className="flex flex-col items-center gap-1 text-gray-300">
                      <MdStorefront size={32} />
                      <span className="text-xs">No image</span>
                    </div>
                  }
                </div>

                {/* Details */}
                <div className="p-4 flex flex-col flex-1 gap-1">
                  <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-wide">{p.category}</span>
                  <p className="text-sm font-bold text-gray-900 leading-snug line-clamp-2">{p.name}</p>
                  {p.description && (
                    <p className="text-xs text-gray-400 line-clamp-2 mt-0.5">{p.description}</p>
                  )}

                  {/* Price */}
                  <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-gray-400 font-medium">MRP Price</p>
                      <p className="text-base font-black text-gray-900">₹{p.price?.toLocaleString()}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${p.stock <= 0 ? "bg-red-50 text-red-600 border border-red-100" :
                        p.stock <= 10 ? "bg-amber-50 text-amber-700 border border-amber-100" :
                          "bg-emerald-50 text-emerald-700 border border-emerald-100"
                        }`}>
                        {p.stock <= 0 ? "Out of stock" : p.stock <= 10 ? "Low stock" : "In stock"}
                      </span>
                      {p.sizes && p.sizes.length > 0 && (
                        <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-1.5 py-0.5 rounded">
                          {p.sizes.length} Sizes
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* ── Footer ─────────────────────────────────────────────────────────── */}
      <footer className="border-t border-gray-100 bg-white py-5 px-6 text-center">
        <p className="text-xs text-gray-400">
          © {new Date().getFullYear()} Levin Customz. All rights reserved.
          {!user && (
            <> · <Link to="/login" className="text-indigo-500 hover:underline">Sign in</Link></>
          )}
        </p>
      </footer>
    </div>
  )
}
