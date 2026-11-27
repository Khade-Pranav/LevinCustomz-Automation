import { useEffect, useState, useRef, useMemo } from "react"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import { MdSearch, MdClose, MdSort, MdFilterList } from "react-icons/md"

// ── stock visual helper ───────────────────────────────────────────────────────
const getStockPhase = (stock, limit) => {
  if (stock <= 0)           return { label: "Out of Stock", bar: "bg-red-500",    text: "text-red-600",    badge: "bg-red-100 text-red-600" }
  if (stock <= limit)       return { label: "Low",          bar: "bg-red-500",    text: "text-red-600",    badge: "bg-red-100 text-red-600" }
  if (stock <= limit * 2.5) return { label: "Medium",       bar: "bg-yellow-400", text: "text-yellow-600", badge: "bg-yellow-100 text-yellow-700" }
  return                           { label: "Good",          bar: "bg-green-500",  text: "text-green-600",  badge: "bg-green-100 text-green-700" }
}

const STOCK_FILTERS = ["All", "Good", "Medium", "Low", "Out of Stock"]
const SORT_OPTIONS = [
  { label: "Name A–Z",  value: "name_asc"   },
  { label: "Name Z–A",  value: "name_desc"  },
  { label: "Stock ↑",   value: "stock_asc"  },
  { label: "Stock ↓",   value: "stock_desc" },
]

// ── StockModal ────────────────────────────────────────────────────────────────
function StockModal({ product, onClose, onSaved }) {
  const [selectedSize, setSelectedSize] = useState(() => {
    return product.sizes && product.sizes.length > 0 ? product.sizes[0].size : ""
  })
  const [mode, setMode]     = useState("add")
  const [amount, setAmount] = useState("")
  const [saving, setSaving] = useState(false)
  const inputRef            = useRef(null)

  useEffect(() => { inputRef.current?.focus() }, [selectedSize])
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const getSelectedSizeStock = () => {
    if (!selectedSize) return product.stock
    const match = product.sizes.find(s => s.size === selectedSize)
    return match ? match.stock : 0
  }

  const preview = () => {
    const n = Number(amount)
    if (!amount || isNaN(n) || n < 0) return null
    const currentStock = getSelectedSizeStock()
    if (mode === "set")      return n
    if (mode === "add")      return currentStock + n
    if (mode === "subtract") return Math.max(0, currentStock - n)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const n = Number(amount)
    if (isNaN(n) || n < 0 || amount === "") { toast.error("Enter a valid amount"); return }
    setSaving(true)
    try {
      const { data } = await api.patch(`/products/${product._id}/stock`, { mode, amount: n, size: selectedSize })
      const label = selectedSize ? `${selectedSize} stock` : "Stock"
      const sizeStock = selectedSize ? (data.sizes.find(s => s.size === selectedSize)?.stock || 0) : data.stock
      toast.success(`${label} updated → ${sizeStock} units`)
      onSaved(data); onClose()
    } catch { toast.error("Failed to update stock") }
    finally { setSaving(false) }
  }

  const modeConfig = {
    add:      { label: "Add stock",       icon: "+", color: "bg-green-500 text-white", ring: "ring-green-400" },
    subtract: { label: "Remove stock",    icon: "−", color: "bg-red-500 text-white",   ring: "ring-red-400"   },
    set:      { label: "Set exact stock", icon: "=", color: "bg-blue-500 text-white",  ring: "ring-blue-400"  },
  }
  const newVal = preview()

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.45)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden animate-fadeIn">
        <div className="flex items-center gap-3 px-5 pt-5 pb-3">
          {(product.images?.[0] || product.image) && <img src={product.images?.[0] || product.image} alt={product.name} className="w-12 h-12 rounded-xl object-cover bg-gray-100 shrink-0" />}
          <div className="min-w-0">
            <p className="font-semibold text-gray-900 truncate">{product.name}</p>
            <p className="text-xs text-gray-400">{product.category}</p>
          </div>
          <button onClick={onClose} className="ml-auto text-gray-400 hover:text-gray-600 text-xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="px-5 pb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-gray-100 text-gray-600 px-3 py-1 rounded-full">
            Current stock:&nbsp;
            <strong className="text-gray-900">
              {selectedSize ? `${selectedSize} · ` : ""}
              {getSelectedSizeStock()} units
            </strong>
          </span>
        </div>
        <form onSubmit={handleSubmit} className="px-5 pb-5 space-y-4">
          {product.sizes && product.sizes.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">Select Size to Update</label>
              <select
                value={selectedSize}
                onChange={(e) => {
                  setSelectedSize(e.target.value)
                  setAmount("")
                }}
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-950 bg-white focus:ring-2 focus:ring-blue-400 focus:border-transparent outline-none transition cursor-pointer"
              >
                {product.sizes.map((s) => (
                  <option key={s.size} value={s.size}>
                    {s.size} (Current: {s.stock} units)
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(modeConfig).map(([key, cfg]) => (
              <button type="button" key={key} onClick={() => setMode(key)}
                className={`flex flex-col items-center gap-1 py-2 rounded-xl border-2 text-xs font-semibold transition-all
                  ${mode === key ? `${cfg.color} border-transparent shadow-md` : "bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300"}`}>
                <span className={`text-lg font-bold ${mode === key ? "" : "text-gray-400"}`}>{cfg.icon}</span>
                {cfg.label}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Amount (units)</label>
            <input ref={inputRef} type="number" min="0" step="1" placeholder="e.g. 50"
              value={amount} onChange={(e) => setAmount(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent transition placeholder:text-gray-300" />
          </div>
          {newVal !== null && (
            <div className={`flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium
              ${newVal === 0 ? "bg-red-50 text-red-600" : newVal <= (product.lowStockLimit || 10) ? "bg-yellow-50 text-yellow-700" : "bg-green-50 text-green-700"}`}>
              <span>New stock</span>
              <span className="font-bold text-base">{newVal} units</span>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={saving} className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 transition">
              {saving ? "Saving…" : "Update Stock"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── main page ─────────────────────────────────────────────────────────────────
export default function AdminInventory() {
  const [products, setProducts] = useState([])
  const [loading, setLoading]   = useState(true)
  const [editing, setEditing]   = useState(null)
  const [stockAlerts, setStockAlerts] = useState([])

  // ── filter state ────────────────────────────────────────────────────────────
  const [search,       setSearch]      = useState("")
  const [stockFilter,  setStockFilter] = useState("All")
  const [categories,   setCategories]  = useState([])
  const [sortBy,       setSortBy]      = useState("name_asc")
  const [showFilter,   setShowFilter]  = useState(false)

  useEffect(() => {
    api.get("/products")
      .then((res) => setProducts(res.data))
      .catch(() => toast.error("Failed to load inventory"))
      .finally(() => setLoading(false))

    api.get("/stock-alerts")
      .then((res) => setStockAlerts(res.data))
      .catch(() => {})
  }, [])

  const handleSaved = (updated) =>
    setProducts((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))

  const allCategories = useMemo(() =>
    [...new Set(products.map((p) => p.category).filter(Boolean))].sort(), [products])

  const toggleCategory = (cat) =>
    setCategories((prev) => prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat])

  // ── derived list ────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = [...products]
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((p) => p.name.toLowerCase().includes(q) || (p.category || "").toLowerCase().includes(q))
    }
    if (categories.length > 0) list = list.filter((p) => categories.includes(p.category))
    if (stockFilter !== "All") {
      list = list.filter((p) => getStockPhase(p.stock, p.lowStockLimit || 10).label === stockFilter)
    }
    list.sort((a, b) => {
      if (sortBy === "name_asc")   return a.name.localeCompare(b.name)
      if (sortBy === "name_desc")  return b.name.localeCompare(a.name)
      if (sortBy === "stock_asc")  return a.stock - b.stock
      if (sortBy === "stock_desc") return b.stock - a.stock
      return 0
    })
    return list
  }, [products, search, categories, stockFilter, sortBy])

  const chips = []
  if (stockFilter !== "All") chips.push({ key: "stock", label: `Stock: ${stockFilter}`, clear: () => setStockFilter("All") })
  categories.forEach((c) => chips.push({ key: c, label: `Category: ${c}`, clear: () => toggleCategory(c) }))

  const resetAll = () => { setSearch(""); setStockFilter("All"); setCategories([]); setSortBy("name_asc") }

  // summary counts
  const stockCounts = useMemo(() => {
    const counts = { "Good": 0, "Medium": 0, "Low": 0, "Out of Stock": 0 }
    products.forEach((p) => { counts[getStockPhase(p.stock, p.lowStockLimit || 10).label]++ })
    return counts
  }, [products])

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
        <h1 className="text-2xl font-bold text-gray-900 mb-1">Inventory</h1>
        <p className="text-sm text-gray-500 mb-5">Monitor and adjust stock levels across all products</p>

        {/* ── Summary stats ── */}
        {!loading && (
          <div className="grid grid-cols-4 gap-3 mb-5">
            {[
              { label: "Total Products", value: products.length,         color: "bg-gray-900 text-white" },
              { label: "In Stock (Good)",  value: stockCounts["Good"],    color: "bg-green-600 text-white" },
              { label: "Medium",           value: stockCounts["Medium"],  color: "bg-yellow-500 text-white" },
              { label: "Low / Out",        value: stockCounts["Low"] + stockCounts["Out of Stock"], color: "bg-red-500 text-white" },
            ].map((s) => (
              <div key={s.label} className={`${s.color} rounded-xl p-4 flex flex-col gap-1`}>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-xs opacity-80">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── Smart Stock Alerts Widget ── */}
        {!loading && stockAlerts.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 mb-5 animate-fadeIn">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">🚨</span>
              <h2 className="text-sm font-bold text-gray-900">Smart Stock Alerts & Restocking Priorities</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-48 overflow-y-auto pr-1">
              {stockAlerts.map((alert, idx) => {
                let badgeColor = "bg-amber-100 text-amber-700 border-amber-200";
                let alertLabel = "Low Stock";
                if (alert.priority === "CRITICAL") {
                  badgeColor = "bg-red-100 text-red-700 border-red-200 animate-pulse";
                  alertLabel = `Critical: Out in ${alert.daysToDepletion}d`;
                } else if (alert.priority === "HIGH") {
                  badgeColor = "bg-orange-100 text-orange-700 border-orange-200";
                  alertLabel = `Runout: ${alert.daysToDepletion}d`;
                } else if (alert.priority === "OUT_OF_STOCK" || alert.stock === 0) {
                  badgeColor = "bg-rose-600 text-white border-transparent";
                  alertLabel = "OUT OF STOCK";
                }

                return (
                  <div key={idx} className="flex justify-between items-center bg-gray-50/50 hover:bg-gray-50 border border-gray-100 rounded-xl p-3 text-xs transition duration-200">
                    <div className="min-w-0 mr-2">
                      <p className="font-bold text-gray-900 truncate">{alert.name}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {alert.size && alert.size !== "None" ? `Size: ${alert.size} · ` : ""}
                        Stock: <span className="font-semibold text-gray-750">{alert.stock}</span>
                      </p>
                      {alert.salesVelocity > 0 && (
                        <p className="text-[9px] text-indigo-500 font-medium">Velocity: {alert.salesVelocity} units/day</p>
                      )}
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black border uppercase tracking-wider shrink-0 shadow-2xs ${badgeColor}`}>
                      {alertLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Search + filter bar ── */}
        <div className="flex flex-wrap gap-3 items-center mb-4">
          <div className="relative flex-1 min-w-56">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input type="text" placeholder="Search product name or category…" value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition" />
            {search && <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><MdClose size={14} /></button>}
          </div>

          {/* Stock pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {STOCK_FILTERS.map((s) => (
              <button key={s} onClick={() => setStockFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  stockFilter === s
                    ? s === "Good" ? "bg-green-600 text-white border-transparent"
                    : s === "Medium" ? "bg-yellow-500 text-white border-transparent"
                    : s === "Low" || s === "Out of Stock" ? "bg-red-500 text-white border-transparent"
                    : "bg-gray-900 text-white border-transparent"
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
                }`}>{s}</button>
            ))}
          </div>

          {/* Sort */}
          <div className="relative">
            <MdSort className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
              className="pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition bg-white text-gray-700 appearance-none cursor-pointer">
              {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>

          {/* Category filter toggle */}
          {allCategories.length > 0 && (
            <button onClick={() => setShowFilter(!showFilter)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${showFilter ? "bg-gray-900 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"}`}>
              <MdFilterList size={15} /> Category {showFilter ? "▲" : "▼"}
            </button>
          )}
        </div>

        {/* ── Category filter panel ── */}
        {showFilter && allCategories.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-4 mb-4 shadow-sm">
            <p className="text-xs font-semibold text-gray-500 mb-2">Filter by Category</p>
            <div className="flex flex-wrap gap-2">
              {allCategories.map((cat) => (
                <button key={cat} onClick={() => toggleCategory(cat)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    categories.includes(cat) ? "bg-indigo-600 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-indigo-400"
                  }`}>{cat}</button>
              ))}
            </div>
          </div>
        )}

        {/* ── Active chips ── */}
        {chips.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4 items-center">
            <span className="text-xs text-gray-400 font-medium">Filters:</span>
            {chips.map((c) => (
              <span key={c.key} className="flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-200">
                {c.label}
                <button onClick={c.clear} className="ml-1 hover:text-indigo-900"><MdClose size={11} /></button>
              </span>
            ))}
            <button onClick={resetAll} className="text-xs text-gray-400 hover:text-red-500 transition underline ml-1">Clear all</button>
          </div>
        )}

        <p className="text-xs text-gray-400 mb-3">{filtered.length} product{filtered.length !== 1 ? "s" : ""}</p>

        {/* ── Grid ── */}
        {loading ? (
          <p className="text-sm text-gray-400">Loading…</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-sm font-medium text-gray-500">No products match your filters</p>
            <button onClick={resetAll} className="mt-3 text-xs text-indigo-600 hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((p) => {
              const limit = p.lowStockLimit || 10
              const max   = Math.max(p.stock, limit * 5, 50)
              const pct   = Math.min(100, Math.round((p.stock / max) * 100))
              const phase = getStockPhase(p.stock, limit)
              return (
                <div key={p._id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-col gap-2">
                  <div className="flex items-center gap-3">
                    {(p.images?.[0] || p.image) && <img src={p.images?.[0] || p.image} alt={p.name} className="w-10 h-10 rounded-lg object-cover bg-gray-100 shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate">{p.name}</p>
                      <p className="text-xs text-gray-400">{p.category}</p>
                      {p.description && <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{p.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${phase.badge}`}>{p.stock} units</span>
                    <span className={`text-[10px] font-medium ${phase.text}`}>{phase.label}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div className={`h-2 rounded-full transition-all ${phase.bar}`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-gray-450 mt-0.5">
                    <span>Limit: {limit} units</span>
                    {p.predictedDemand > 0 && (() => {
                      const pct = p.stock > 0 ? Math.round((p.predictedDemand / p.stock) * 100) : null;
                      const pctText = pct !== null ? `${pct}%` : "Out of Stock";
                      return (
                        <span className="text-amber-700 font-extrabold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shadow-2xs">
                          🔮 Demand: {p.predictedDemand} ({pctText})
                        </span>
                      );
                    })()}
                  </div>
                  {p.sizes && p.sizes.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1 border-t border-gray-100/50 pt-2">
                      {p.sizes.map((s) => (
                        <span key={s.size} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-gray-50 text-gray-500 border border-gray-100">
                          {s.size}: <strong className="text-gray-800">{s.stock}</strong>
                          {s.distributorPrice > 0 && <span className="text-green-600 ml-0.5">₹{s.distributorPrice}</span>}
                          {s.customerPrice > 0 && <span className="text-amber-600 ml-0.5">/₹{s.customerPrice}</span>}
                        </span>
                      ))}
                    </div>
                  )}
                  <button onClick={() => setEditing(p)}
                    className="mt-1 w-full text-xs font-semibold py-1.5 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-900 hover:text-white hover:border-transparent transition-all">
                    Edit Stock
                  </button>
                </div>
              )
            })}
          </div>
        )}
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

      {editing && <StockModal product={editing} onClose={() => setEditing(null)} onSaved={handleSaved} />}

      <style>{`
        @keyframes fadeIn { from { opacity:0; transform:scale(.95) } to { opacity:1; transform:scale(1) } }
        .animate-fadeIn { animation: fadeIn .15s ease-out both }
      `}</style>
    </div>
  )
}
