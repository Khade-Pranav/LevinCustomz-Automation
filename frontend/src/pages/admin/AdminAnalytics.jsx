import { useEffect, useState } from "react"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell,
} from "recharts"

// STATUS_COLORS unused

function buildSalesTrends(orders) {
  if (!Array.isArray(orders)) return []
  const map = {}
  orders
    .filter((o) => o && o.status === "Approved")
    .forEach((o) => {
      const d = new Date(o.createdAt)
      const key = d.toLocaleString("en-IN", { month: "short", year: "2-digit" })
      map[key] = (map[key] || 0) + (o.totalAmount || 0)
    })
  return Object.entries(map)
    .sort(([a], [b]) => new Date("1 " + a) - new Date("1 " + b))
    .map(([month, sales]) => ({ month, sales }))
}

function buildProductSales(orders) {
  if (!Array.isArray(orders)) return []
  const map = {}
  orders.forEach((o) => {
    o?.products?.forEach((item) => {
      if (!item) return
      const name = item.name?.replace("LED ", "") || item.productId?.name?.replace("LED ", "") || "—"
      map[name] = (map[name] || 0) + (item.qty || 0)
    })
  })
  return Object.entries(map)
    .map(([name, qty]) => ({ name, sales: qty }))
    .sort((a, b) => b.sales - a.sales)
    .slice(0, 7)
}

// buildOrderStatus unused


function buildDistributorRevenue(orders, distributors) {
  if (!Array.isArray(orders) || !Array.isArray(distributors)) return []
  const revenue = {}
  distributors.forEach((d) => {
    if (d && d.name) {
      revenue[d.name] = 0
    }
  })
  orders
    .filter((o) => o && o.status === "Approved")
    .forEach((o) => {
      const name = o.distributorId?.name || "Independent"
      revenue[name] = (revenue[name] || 0) + (o.totalAmount || 0)
    })
  return Object.entries(revenue)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
}

function buildCategorySales(orders, products) {
  if (!Array.isArray(orders) || !Array.isArray(products)) return []
  const productCategoryMap = {}
  products.forEach((p) => {
    if (p && p._id) {
      productCategoryMap[p._id] = p.category
    }
  })

  const counts = {}
  orders.forEach((o) => {
    o?.products?.forEach((item) => {
      if (!item) return
      const prodId = item.productId?._id || item.productId
      const category = item.category || productCategoryMap[prodId] || "Other"
      counts[category] = (counts[category] || 0) + (item.qty || 0)
    })
  })
  return Object.entries(counts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
}

const CATEGORY_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6"]

export default function AdminAnalytics() {
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [distributors, setDistributors] = useState([])
  const [customers, setCustomers] = useState([])
  const [aiData, setAiData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  useEffect(() => {
    Promise.all([
      api.get("/orders"),
      api.get("/products"),
      api.get("/users"),
      api.get("/customers"),
      api.get("/analytics").catch(() => null), // Fail-safe fallback if backend AI not running yet
    ])
      .then(([ordersRes, productsRes, usersRes, customersRes, aiRes]) => {
        setOrders(ordersRes.data)
        setProducts(productsRes.data)
        setDistributors(usersRes.data)
        setCustomers(customersRes.data)
        if (aiRes) setAiData(aiRes.data)
      })
      .catch(() => toast.error("Failed to load analytics"))
      .finally(() => setLoading(false))
  }, [])

  const handleSyncPredictions = async () => {
    setSyncing(true)
    const loadToast = toast.loading("Syncing demand predictions...")
    try {
      await api.post("/analytics/sync-predictions")
      toast.success("Demand predictions updated in database!", { id: loadToast })
      const res = await api.get("/analytics")
      setAiData(res.data)
    } catch (err) {
      console.error("Sync failed:", err);
      toast.error("Prediction sync failed. Check if AI service is running.", { id: loadToast })
    } finally {
      setSyncing(false)
    }
  }

  const handleRetrainModel = async () => {
    setSyncing(true)
    const loadToast = toast.loading("Retraining AI models (this may take up to a minute)...")
    try {
      await api.post("/analytics/retrain")
      toast.success("AI models retrained and reloaded successfully!", { id: loadToast })
      const res = await api.get("/analytics")
      setAiData(res.data)
    } catch (err) {
      console.error("Retrain failed:", err);
      toast.error("Retraining failed. Check python service logs.", { id: loadToast })
    } finally {
      setSyncing(false)
    }
  }

  const totalRevenue = orders
    .filter((o) => o.status === "Approved")
    .reduce((s, o) => s + (o.totalAmount || 0), 0)

  // Combined fallback calculations if AI service is not running
  const salesTrends = aiData?.monthlyTrends || buildSalesTrends(orders)
  const productSales = aiData?.topProducts || buildProductSales(orders)
  // orderStatus unused
  const categorySales = buildCategorySales(orders, products)
  const distributorRevenue = buildDistributorRevenue(orders, distributors)

  // Format revenue split for pie chart
  const revenueSplitData = aiData?.revenueSplit ? [
    { name: "Wholesale (Distributors)", value: aiData.revenueSplit.distributor },
    { name: "Retail (Customers)", value: aiData.revenueSplit.customer }
  ] : [
    { name: "Wholesale (Distributors)", value: totalRevenue },
    { name: "Retail (Customers)", value: 0 }
  ];

  const SPLIT_COLORS = ["#6366f1", "#10b981"];

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-50 overflow-hidden">
        <AdminSidebar />
        <main className="flex-1 p-8">
          <p className="text-sm text-gray-400">Loading analytics...</p>
        </main>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
          <div className="flex justify-between items-start mb-6 pr-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Analytics Dashboard</h1>
              <p className="text-sm text-gray-500">Overview of business performance and AI intelligence insights</p>
            </div>
            {aiData && (
              <div className="flex gap-2">
                <button
                  disabled={syncing}
                  onClick={handleSyncPredictions}
                  className="px-3.5 py-2 text-xs font-bold bg-white text-gray-700 border border-gray-200 rounded-xl shadow-xs hover:bg-gray-50 disabled:opacity-50 transition"
                >
                  🔄 Sync Predictions
                </button>
                <button
                  disabled={syncing}
                  onClick={handleRetrainModel}
                  className="px-3.5 py-2 text-xs font-bold bg-gray-900 text-white rounded-xl shadow-xs hover:bg-gray-800 disabled:opacity-50 transition"
                >
                  🚀 Retrain AI
                </button>
              </div>
            )}
          </div>

          {/* AI Generated Business Insights Card */}
          {aiData && aiData.insights && aiData.insights.length > 0 && (
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 shadow-md mb-8 relative overflow-hidden group border border-indigo-900/50">
              <div className="absolute right-0 top-0 w-32 h-32 bg-indigo-500/10 rounded-full blur-3xl group-hover:bg-indigo-500/20 transition-all duration-500" />
              <div className="flex items-center gap-2 mb-4">
                <span className="text-lg">🪄</span>
                <h3 className="text-sm font-extrabold tracking-wider text-indigo-300 uppercase">AI-Generated Business Intelligence</h3>
              </div>
              <ul className="space-y-3.5 text-xs text-indigo-100 font-medium">
                {aiData.insights.map((insight, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span className="text-indigo-400 mt-0.5 shrink-0 text-sm">✦</span>
                    <span className="leading-relaxed">{insight}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
            {[
              { label: "Combined Revenue", value: `₹${(totalRevenue + (aiData?.revenueSplit?.customer || 0)).toLocaleString()}` },
              { label: "Distributor Orders", value: aiData?.orderCounts?.approvedDist || orders.length },
              { label: "Customer Orders", value: aiData?.orderCounts?.approvedCust || customers.length },
              { label: "Products Catalog", value: products.length },
              { label: "Active Distributors", value: distributors.length },
            ].map((s) => (
              <div key={s.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 hover:scale-[1.01] transition-transform duration-200">
                <p className="text-xs text-gray-400 mb-1 font-semibold">{s.label}</p>
                <p className="text-2xl font-bold text-gray-900">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Row 1: Sales Trends & Wholesale/Retail Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Sales Trends */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-6">Combined Sales Trends (Approved Revenue)</h2>
              {salesTrends.length === 0 ? (
                <p className="text-xs text-gray-400">No approved orders yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={salesTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    <Line type="monotone" dataKey="sales" stroke="#4f46e5" strokeWidth={2} dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Wholesale vs Retail Distribution */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">Revenue Split (Wholesale vs Retail)</h2>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={revenueSplitData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    label={false}
                  >
                    {revenueSplitData.map((entry, index) => (
                      <Cell key={entry.name} fill={SPLIT_COLORS[index % SPLIT_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-6 mt-3">
                {revenueSplitData.map((entry, index) => (
                  <div key={entry.name} className="flex items-center gap-2">
                    <span className="inline-block w-3 h-3 rounded-full" style={{ backgroundColor: SPLIT_COLORS[index] }} />
                    <span className="text-xs text-gray-600 font-bold">
                      {entry.name}
                      <span className="ml-1.5 text-gray-400">({((entry.value / (revenueSplitData[0].value + revenueSplitData[1].value || 1)) * 100).toFixed(0)}%)</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Row 2: Top Products & Distributor Revenues */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Top Products */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-6">Top Selling Products (Combined Volume)</h2>
              {productSales.length === 0 ? (
                <p className="text-xs text-gray-400">No product data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={productSales} barSize={32}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#9ca3af" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} allowDecimals={false} />
                    <Tooltip formatter={(v) => `${v} units`} />
                    <Bar dataKey="sales" fill="#312e81" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Frequently Bought Together Widget */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-6">Frequently Ordered Product Combinations</h2>
              {aiData?.topCombinations && aiData.topCombinations.length > 0 ? (
                <div className="space-y-4">
                  {aiData.topCombinations.map((combo, i) => (
                    <div key={i} className="flex justify-between items-center p-3 bg-indigo-50/45 rounded-xl border border-indigo-100 hover:scale-[1.01] transition-transform">
                      <div className="text-xs font-semibold text-gray-800">
                        <span className="inline-block w-5 h-5 rounded-full bg-indigo-200 text-indigo-700 text-[10px] font-bold text-center leading-5 mr-2">{i+1}</span>
                        {combo.pair}
                      </div>
                      <span className="text-[10px] font-extrabold uppercase bg-indigo-600 text-white px-2 py-0.5 rounded shadow-xs">
                        Ordered {combo.count}x
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">Insufficient transaction density to suggest bundle metrics.</p>
              )}
            </div>
          </div>

          {/* Row 3: Sales by Product Category & Distributor Revenue */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Product Category Sales (Donut) */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-4">Sales by Product Category</h2>
              {categorySales.length === 0 ? (
                <p className="text-xs text-gray-400">No product sales yet.</p>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={categorySales}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        label={false}
                      >
                        {categorySales.map((entry, index) => (
                          <Cell key={entry.name} fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => [`${v} units`]} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Custom legend */}
                  <div className="flex flex-wrap justify-center gap-4 mt-3">
                    {categorySales.map((entry, index) => (
                      <div key={entry.name} className="flex items-center gap-2">
                        <span
                          className="inline-block w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                        />
                        <span className="text-xs text-gray-600 font-medium">
                          {entry.name}
                          <span className="ml-1 text-gray-400">({entry.value} units)</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Distributor Revenue (Horizontal Bar Chart) */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-sm font-semibold text-gray-900 mb-6">Top Distributors by Approved Revenue</h2>
              {distributorRevenue.length === 0 ? (
                <p className="text-xs text-gray-400">No approved order data yet.</p>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={distributorRevenue} layout="vertical" barSize={24} margin={{ left: 10, right: 30, top: 10, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                    <XAxis type="number" tick={{ fontSize: 11, fill: "#9ca3af" }} />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: 11, fill: "#9ca3af" }} width={80} />
                    <Tooltip formatter={(v) => `₹${v.toLocaleString()}`} />
                    <Bar dataKey="value" fill="#059669" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <footer className="border-t border-gray-100 bg-white px-8 py-4 shrink-0">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400 font-semibold">
              © {new Date().getFullYear()} <span className="font-semibold text-gray-500">Levin Customz</span>. All rights reserved.
            </p>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">Admin Portal</span>
          </div>
        </footer>
      </main>
    </div>
  )
}
