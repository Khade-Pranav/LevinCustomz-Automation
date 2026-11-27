import { useEffect, useState, useMemo } from "react"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import { MdAdd, MdEdit, MdDelete, MdClose, MdUploadFile, MdSearch, MdSort, MdFilterList } from "react-icons/md"

const MAX_IMAGES = 5

const getStockPhase = (stock, limit) => {
  if (stock <= 0)           return { label: "Out of Stock", badge: "bg-red-100 text-red-600" }
  if (stock <= limit)       return { label: "Low",          badge: "bg-red-100 text-red-600" }
  if (stock <= limit * 2.5) return { label: "Medium",       badge: "bg-yellow-100 text-yellow-700" }
  return                           { label: "In Stock",     badge: "bg-green-100 text-green-700" }
}

const empty = { name: "", category: "", description: "", stock: "", distributorPrice: "", customerPrice: "", lowStockLimit: "10" }

const SORT_OPTIONS = [
  { label: "Name A–Z",    value: "name_asc"   },
  { label: "Name Z–A",    value: "name_desc"  },
  { label: "Stock ↑",     value: "stock_asc"  },
  { label: "Stock ↓",     value: "stock_desc" },
  { label: "Price ↑",     value: "price_asc"  },
  { label: "Price ↓",     value: "price_desc" },
]

export default function AdminProducts() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(empty)
  const [saving, setSaving] = useState(false)
  const [deleteId, setDeleteId] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // ── Sizes state ────────────────────────────────────────────────────────────
  const [enableSizes, setEnableSizes] = useState(false)
  const [sizesList, setSizesList] = useState([])
  const [isCustomCategory, setIsCustomCategory] = useState(false)

  // When sizesList changes and sizes is enabled, auto-update form.stock + prices
  useEffect(() => {
    if (enableSizes) {
      const sum = sizesList.reduce((acc, item) => acc + (item.stock || 0), 0)
      const dPrices = sizesList.filter((s) => s.distributorPrice > 0).map((s) => s.distributorPrice)
      const cPrices = sizesList.filter((s) => s.customerPrice > 0).map((s) => s.customerPrice)
      setForm((prev) => ({
        ...prev,
        stock: String(sum),
        distributorPrice: dPrices.length > 0 ? String(Math.min(...dPrices)) : "",
        customerPrice: cPrices.length > 0 ? String(Math.min(...cPrices)) : "",
      }))
    }
  }, [sizesList, enableSizes])

  const handleAddSize = () => {
    if (sizesList.length >= 10) {
      toast.error("Maximum 10 sizes allowed")
      return
    }
    setSizesList([...sizesList, { size: "", stock: 0, distributorPrice: 0, customerPrice: 0 }])
  }



  // ── Multi-image state ─────────────────────────────────────────────────────
  // Each preview item: { url: string, file: File | null, isExisting: boolean }
  const [imagePreviews, setImagePreviews] = useState([])

  // ── filter state ────────────────────────────────────────────────────────────
  const [search,       setSearch]       = useState("")
  const [stockFilter,  setStockFilter]  = useState("All")   // All | In Stock | Low | Out of Stock
  const [categories,   setCategories]   = useState([])       // selected categories
  const [sortBy,       setSortBy]       = useState("name_asc")
  const [priceMin,     setPriceMin]     = useState("")
  const [priceMax,     setPriceMax]     = useState("")
  const [showFilter,   setShowFilter]   = useState(false)

  // ── Pagination state ────────────────────────────────────────────────────────
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  useEffect(() => {
    setCurrentPage(1)
  }, [search, stockFilter, categories, sortBy, priceMin, priceMax])

  const fetchProducts = () => {
    api.get("/products")
      .then((res) => setProducts(res.data))
      .catch(() => toast.error("Failed to load products"))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchProducts() }, [])

  // derive all unique categories from products
  const allCategories = useMemo(() =>
    [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
  [products])

  const toggleCategory = (cat) =>
    setCategories((prev) => prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat])

  const STOCK_FILTERS = ["All", "In Stock", "Low", "Out of Stock"]

  // ── derived list ────────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let list = [...products]

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      )
    }

    if (categories.length > 0) {
      list = list.filter((p) => categories.includes(p.category))
    }

    if (stockFilter !== "All") {
      list = list.filter((p) => {
        const { label } = getStockPhase(p.stock, p.lowStockLimit || 10)
        return label === stockFilter
      })
    }

    if (priceMin !== "") list = list.filter((p) => (p.distributorPrice || 0) >= Number(priceMin))
    if (priceMax !== "") list = list.filter((p) => (p.distributorPrice || 0) <= Number(priceMax))

    list.sort((a, b) => {
      if (sortBy === "name_asc")   return a.name.localeCompare(b.name)
      if (sortBy === "name_desc")  return b.name.localeCompare(a.name)
      if (sortBy === "stock_asc")  return a.stock - b.stock
      if (sortBy === "stock_desc") return b.stock - a.stock
      if (sortBy === "price_asc")  return (a.distributorPrice || 0) - (b.distributorPrice || 0)
      if (sortBy === "price_desc") return (b.distributorPrice || 0) - (a.distributorPrice || 0)
      return 0
    })
    return list
  }, [products, search, categories, stockFilter, sortBy, priceMin, priceMax])

  const totalPages = Math.ceil(filtered.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedProducts = useMemo(() => {
    return filtered.slice(startIndex, endIndex)
  }, [filtered, startIndex, endIndex])

  // active chips
  const chips = []
  if (stockFilter !== "All") chips.push({ key: "stock", label: `Stock: ${stockFilter}`, clear: () => setStockFilter("All") })
  if (priceMin !== "")       chips.push({ key: "pmin",  label: `Dist. ≥ ₹${priceMin}`,  clear: () => setPriceMin("") })
  if (priceMax !== "")       chips.push({ key: "pmax",  label: `Dist. ≤ ₹${priceMax}`,  clear: () => setPriceMax("") })
  categories.forEach((c)  => chips.push({ key: c,       label: `Category: ${c}`,          clear: () => toggleCategory(c) }))

  const resetAll = () => {
    setSearch(""); setStockFilter("All"); setCategories([])
    setSortBy("name_asc"); setPriceMin(""); setPriceMax("")
  }

  // ── Helper: get first image URL (handles both old `image` and new `images` field) ──
  const getFirstImage = (p) => {
    if (p.images && p.images.length > 0) return p.images[0]
    if (p.image) return p.image   // backward compat with old data
    return null
  }

  // ── modal helpers ────────────────────────────────────────────────────────────
  const openAdd = () => {
    setEditing(null); setForm(empty); setImagePreviews([]); setEnableSizes(false); setSizesList([]); setIsCustomCategory(false); setModal(true)
  }
  const openEdit = (p) => {
    setEditing(p)
    setForm({ name: p.name, category: p.category, description: p.description || "", stock: p.stock, distributorPrice: p.distributorPrice, customerPrice: p.customerPrice, lowStockLimit: p.lowStockLimit })
    // Populate previews from existing images
    const existingImages = (p.images && p.images.length > 0) ? p.images : (p.image ? [p.image] : [])
    setImagePreviews(existingImages.map((url) => ({ url, file: null, isExisting: true })))
    const hasSizes = p.sizes && p.sizes.length > 0
    setEnableSizes(hasSizes)
    setSizesList(hasSizes ? p.sizes.map((s) => ({
      size: s.size,
      stock: s.stock || 0,
      distributorPrice: s.distributorPrice || 0,
      customerPrice: s.customerPrice || 0,
    })) : [])
    setIsCustomCategory(false)
    setModal(true)
  }

  const handleImageAdd = (e) => {
    const files = Array.from(e.target.files)
    if (!files.length) return

    const slotsAvailable = MAX_IMAGES - imagePreviews.length
    if (slotsAvailable <= 0) {
      toast.error(`Maximum ${MAX_IMAGES} images allowed`)
      return
    }

    const filesToAdd = files.slice(0, slotsAvailable)
    if (files.length > slotsAvailable) {
      toast(`Only ${slotsAvailable} more image${slotsAvailable !== 1 ? "s" : ""} can be added`, { icon: "⚠️" })
    }

    const newPreviews = filesToAdd.map((file) => ({
      url: URL.createObjectURL(file),
      file,
      isExisting: false,
    }))

    setImagePreviews((prev) => [...prev, ...newPreviews])
    // Reset the input so same file can be selected again
    e.target.value = ""
  }

  const removeImage = (index) => {
    setImagePreviews((prev) => {
      const item = prev[index]
      // Revoke object URL for new files to prevent memory leaks
      if (!item.isExisting && item.url) {
        URL.revokeObjectURL(item.url)
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true)
    try {
      const data = new FormData()
      Object.entries(form).forEach(([k, v]) => data.append(k, v))

      // Separate existing image URLs and new files
      const existingUrls = imagePreviews.filter((p) => p.isExisting).map((p) => p.url)
      const newFiles = imagePreviews.filter((p) => !p.isExisting && p.file)

      // Send existing images as JSON array so backend knows which to keep
      data.append("existingImages", JSON.stringify(existingUrls))

      // Append all new files
      newFiles.forEach((item) => {
        data.append("images", item.file)
      })

      // Send sizes list
      data.append("sizes", JSON.stringify(enableSizes ? sizesList : []))

      if (editing) { await api.put(`/products/${editing._id}`, data); toast.success("Product updated") }
      else         { await api.post("/products", data);              toast.success("Product added") }
      setModal(false); fetchProducts()
    } catch (err) { toast.error(err.response?.data?.message || "Failed to save product") }
    finally { setSaving(false) }
  }
  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/products/${deleteId}`); toast.success("Product deleted")
      setProducts((prev) => prev.filter((p) => p._id !== deleteId)); setDeleteId(null)
    } catch { toast.error("Failed to delete product") }
    finally { setDeleting(false) }
  }
  const deletingProduct = products.find((p) => p._id === deleteId)

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
        <div className="flex items-center justify-between mb-5 pr-16">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-1">Products</h1>
            <p className="text-sm text-gray-500">Manage your product catalog</p>
          </div>
          <button
            onClick={openAdd}
            className="flex items-center gap-2 bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg hover:bg-gray-700 transition"
          >
            <MdAdd size={18} /> Add Product
          </button>
        </div>

        {/* ── Search + filter bar ── */}
        <div className="flex flex-wrap gap-3 items-center mb-4">
          <div className="relative flex-1 min-w-56">
            <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by name, category, description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
            />
            {search && <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"><MdClose size={14} /></button>}
          </div>

          {/* Stock status pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {STOCK_FILTERS.map((s) => (
              <button key={s} onClick={() => setStockFilter(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  stockFilter === s
                    ? s === "In Stock" ? "bg-green-600 text-white border-transparent"
                    : s === "Low"      ? "bg-yellow-500 text-white border-transparent"
                    : s === "Out of Stock" ? "bg-red-500 text-white border-transparent"
                    : "bg-gray-900 text-white border-transparent"
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
                }`}
              >{s}</button>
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

          <button onClick={() => setShowFilter(!showFilter)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${showFilter ? "bg-gray-900 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"}`}>
            <MdFilterList size={15} /> Filters {showFilter ? "▲" : "▼"}
          </button>
        </div>

        {/* ── Advanced filter panel ── */}
        {showFilter && (
          <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-4 shadow-sm space-y-4">
            {/* Category multi-select */}
            {allCategories.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-500 mb-2">Category</p>
                <div className="flex flex-wrap gap-2">
                  {allCategories.map((cat) => (
                    <button key={cat} onClick={() => toggleCategory(cat)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                        categories.includes(cat)
                          ? "bg-indigo-600 text-white border-transparent"
                          : "bg-white border-gray-200 text-gray-600 hover:border-indigo-400"
                      }`}
                    >{cat}</button>
                  ))}
                </div>
              </div>
            )}
            {/* Price range */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">Min Dist. Price (₹)</label>
                <input type="number" min="0" placeholder="e.g. 100" value={priceMin} onChange={(e) => setPriceMin(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1.5">Max Dist. Price (₹)</label>
                <input type="number" min="0" placeholder="e.g. 5000" value={priceMax} onChange={(e) => setPriceMax(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
              </div>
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

        <p className="text-xs text-gray-400 mb-3">{filtered.length} product{filtered.length !== 1 ? "s" : ""} found</p>

        {/* ── Table ── */}
        {loading ? (
          <p className="text-sm text-gray-400">Loading...</p>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <p className="text-sm font-medium text-gray-500">No products match your filters</p>
            <button onClick={resetAll} className="mt-3 text-xs text-indigo-600 hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3 font-medium">Product</th>
                  <th className="px-5 py-3 font-medium">Category</th>
                  <th className="px-5 py-3 font-medium">Stock</th>
                  <th className="px-5 py-3 font-medium">Dist. Price</th>
                  <th className="px-5 py-3 font-medium">MRP</th>
                  <th className="px-5 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedProducts.map((p) => {
                  const phase = getStockPhase(p.stock, p.lowStockLimit || 10)
                  const firstImg = getFirstImage(p)
                  const imgCount = (p.images && p.images.length) || (p.image ? 1 : 0)
                  return (
                    <tr key={p._id} className="border-b border-gray-50 last:border-0 hover:bg-gray-50 transition">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          {firstImg
                            ? <div className="relative shrink-0">
                                <img src={firstImg} alt={p.name} className="w-9 h-9 rounded-lg object-cover bg-gray-100" />
                                {imgCount > 1 && (
                                  <span className="absolute -top-1.5 -right-1.5 bg-gray-900 text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                                    {imgCount}
                                  </span>
                                )}
                              </div>
                            : <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 text-xs shrink-0">No img</div>
                          }
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-gray-900">{p.name}</p>
                              {p.predictedDemand > 0 && (() => {
                                const pct = p.stock > 0 ? Math.round((p.predictedDemand / p.stock) * 100) : null;
                                const pctText = pct !== null ? `${pct}%` : "Out of Stock";
                                return (
                                  <span className="text-amber-700 font-extrabold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded text-[9px] shadow-2xs shrink-0" title={`Predicted demand: ${p.predictedDemand} units (${pctText} of stock)`}>
                                    🔮 {p.predictedDemand} ({pctText})
                                  </span>
                                );
                              })()}
                            </div>
                            {p.description && <p className="text-xs text-gray-400 truncate max-w-50">{p.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3 text-gray-500">{p.category}</td>
                      <td className="px-5 py-3">
                        <span className={`text-xs font-semibold px-2 py-1 rounded-full ${phase.badge}`}>
                          {p.stock} <span className="font-normal text-[10px]">({phase.label})</span>
                        </span>
                        {p.sizes && p.sizes.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5 max-w-52">
                            {p.sizes.map((s) => (
                              <span key={s.size} className="text-[9px] bg-gray-50 text-gray-500 px-1.5 py-0.5 rounded border border-gray-100 font-bold shrink-0">
                                {s.size}: <strong className="text-gray-800">{s.stock}</strong>
                                {s.distributorPrice > 0 && <span className="text-green-600 ml-0.5">₹{s.distributorPrice}</span>}
                                {s.customerPrice > 0 && <span className="text-amber-600 ml-0.5">/₹{s.customerPrice}</span>}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-gray-700">₹{p.distributorPrice}</td>
                      <td className="px-5 py-3 text-gray-500">₹{p.customerPrice}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 hover:text-gray-900 transition"><MdEdit size={16} /></button>
                          <button onClick={() => setDeleteId(p._id)} className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-600 transition"><MdDelete size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {/* Pagination Control Bar */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-5 py-4 border-t border-gray-150 bg-gray-50/50">
                <p className="text-xs text-gray-500 font-medium">
                  Showing <span className="font-semibold text-gray-800">{startIndex + 1}</span> to{" "}
                  <span className="font-semibold text-gray-800">
                    {Math.min(endIndex, filtered.length)}
                  </span>{" "}
                  of <span className="font-semibold text-gray-800">{filtered.length}</span> products
                </p>
                <div className="flex gap-1.5 items-center">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white transition cursor-pointer"
                  >
                    Previous
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((page) => {
                      return (
                        totalPages <= 7 ||
                        page === 1 ||
                        page === totalPages ||
                        Math.abs(page - currentPage) <= 1
                      );
                    })
                    .map((page, idx, arr) => {
                      const prevPage = arr[idx - 1];
                      const showEllipsis = prevPage && page - prevPage > 1;
                      return (
                        <div key={page} className="flex gap-1.5 items-center">
                          {showEllipsis && <span className="text-xs text-gray-400 px-1 font-bold">...</span>}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition ${
                              currentPage === page
                                ? "bg-gray-900 text-white border border-transparent shadow-sm"
                                : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 cursor-pointer"
                            }`}
                          >
                            {page}
                          </button>
                        </div>
                      );
                    })}
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-gray-200 text-gray-700 rounded-xl hover:bg-gray-50 disabled:opacity-50 disabled:hover:bg-white transition cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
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

      {/* Add / Edit Modal */}
      {modal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-base font-bold text-gray-900">{editing ? "Edit Product" : "Add Product"}</h2>
              <button onClick={() => setModal(false)} className="p-1.5 rounded-lg hover:bg-gray-100 transition"><MdClose size={18} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6">
              {/* ── Multi-Image Upload Area ── */}
              <div className="mb-6">
                <label className="block text-xs font-medium text-gray-600 mb-2">
                  Product Images
                  <span className="text-gray-400 font-normal ml-1.5">({imagePreviews.length}/{MAX_IMAGES})</span>
                </label>

                <div className="grid grid-cols-5 gap-3">
                  {/* Existing + new previews */}
                  {imagePreviews.map((item, idx) => (
                    <div key={idx} className="relative group aspect-square rounded-xl overflow-hidden border-2 border-gray-200 bg-gray-50">
                      <img src={item.url} alt={`preview-${idx}`} className="w-full h-full object-cover" />
                      {/* Remove button */}
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="absolute top-1 right-1 w-5 h-5 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-sm"
                      >
                        <MdClose size={12} />
                      </button>
                      {/* Badge: existing vs new */}
                      {item.isExisting && (
                        <span className="absolute bottom-1 left-1 bg-green-600/90 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                          Saved
                        </span>
                      )}
                      {!item.isExisting && (
                        <span className="absolute bottom-1 left-1 bg-blue-600/90 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                          New
                        </span>
                      )}
                    </div>
                  ))}

                  {/* Add more button (show only if under limit) */}
                  {imagePreviews.length < MAX_IMAGES && (
                    <label className="aspect-square flex flex-col items-center justify-center gap-1 border-2 border-dashed border-gray-200 hover:border-gray-400 rounded-xl cursor-pointer transition bg-gray-50 hover:bg-gray-100">
                      <MdUploadFile size={22} className="text-gray-300" />
                      <p className="text-[9px] text-gray-400 text-center px-1 leading-tight">
                        {imagePreviews.length === 0 ? "Upload" : "Add more"}
                      </p>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={handleImageAdd}
                      />
                    </label>
                  )}
                </div>

                <p className="text-[10px] text-gray-300 mt-2">JPG, PNG · Max 5 images · Hover to remove</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Product Name</label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-xs font-medium text-gray-600">Category</label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomCategory(!isCustomCategory)
                        setForm((f) => ({ ...f, category: "" }))
                      }}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 transition"
                    >
                      {isCustomCategory ? "Select Existing" : "+ Add New Category"}
                    </button>
                  </div>
                  {isCustomCategory || allCategories.length === 0 ? (
                    <input
                      type="text"
                      required
                      placeholder="Enter new category name..."
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                    />
                  ) : (
                    <select
                      required
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition cursor-pointer"
                    >
                      <option value="">Select a category</option>
                      {allCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {!enableSizes && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Stock</label>
                      <input
                        type="number"
                        required
                        value={form.stock}
                        onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Dist. Price (₹)</label>
                      <input
                        type="number"
                        required
                        value={form.distributorPrice}
                        onChange={(e) => setForm((f) => ({ ...f, distributorPrice: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">MRP (₹)</label>
                      <input
                        type="number"
                        required
                        value={form.customerPrice}
                        onChange={(e) => setForm((f) => ({ ...f, customerPrice: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Low Stock Limit</label>
                  <input
                    type="number"
                    required
                    value={form.lowStockLimit}
                    onChange={(e) => setForm((f) => ({ ...f, lowStockLimit: e.target.value }))}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
                <textarea rows={3} value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Short product description..."
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-gray-900 transition resize-none" />
              </div>

              {/* Sizes field section */}
              <div className="mt-4 border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-700">Sizes/Attributes (Optional)</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enableSizes}
                      onChange={(e) => {
                        setEnableSizes(e.target.checked)
                        if (!e.target.checked) setSizesList([])
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-gray-900"></div>
                    <span className="ml-2 text-xs font-medium text-gray-600">Enable Sizes</span>
                  </label>
                </div>

                {enableSizes && (
                  <div className="space-y-3 bg-gray-50/50 p-4 rounded-xl border border-gray-150 mt-2">
                    {/* Column headers */}
                    {sizesList.length > 0 && (
                      <div className="grid grid-cols-[1fr_80px_100px_100px_32px] gap-2.5 px-1">
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Size</span>
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">Stock</span>
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">Dist. Price (₹)</span>
                        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider text-center">MRP (₹)</span>
                        <span></span>
                      </div>
                    )}

                    {/* Size rows */}
                    <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                      {sizesList.map((item, idx) => (
                        <div
                          key={idx}
                          className="grid grid-cols-[1fr_80px_100px_100px_32px] gap-2.5 items-center"
                        >
                          <input
                            type="text"
                            placeholder="e.g. 5W, S, XL"
                            value={item.size}
                            required
                            onChange={(e) => {
                              const updated = [...sizesList]
                              updated[idx] = { ...updated[idx], size: e.target.value }
                              setSizesList(updated)
                            }}
                            className="w-full border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition placeholder:text-gray-300"
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={item.stock || ""}
                            onChange={(e) => {
                              const updated = [...sizesList]
                              updated[idx] = { ...updated[idx], stock: Number(e.target.value) || 0 }
                              setSizesList(updated)
                            }}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-center text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition font-medium"
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder="Price"
                            value={item.distributorPrice || ""}
                            onChange={(e) => {
                              const updated = [...sizesList]
                              updated[idx] = { ...updated[idx], distributorPrice: Number(e.target.value) || 0 }
                              setSizesList(updated)
                            }}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-center text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition font-medium"
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder="MRP"
                            value={item.customerPrice || ""}
                            onChange={(e) => {
                              const updated = [...sizesList]
                              updated[idx] = { ...updated[idx], customerPrice: Number(e.target.value) || 0 }
                              setSizesList(updated)
                            }}
                            className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-center text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition font-medium"
                          />
                          <button
                            type="button"
                            onClick={() => setSizesList(sizesList.filter((_, i) => i !== idx))}
                            className="w-8 h-8 flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          >
                            <MdClose size={16} />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Add size button */}
                    <button
                      type="button"
                      onClick={handleAddSize}
                      disabled={sizesList.length >= 10}
                      className="flex items-center justify-center gap-1.5 w-full border border-dashed border-gray-300 hover:border-gray-500 rounded-xl py-2.5 text-xs font-semibold text-gray-600 hover:text-gray-900 bg-white hover:bg-gray-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <MdAdd size={16} />
                      Add Size {sizesList.length > 0 && `(${sizesList.length}/10)`}
                    </button>

                    {sizesList.length === 0 && (
                      <div className="flex flex-col items-center justify-center py-6 text-center border border-dashed border-gray-200 rounded-xl bg-white/50">
                        <p className="text-xs font-medium text-gray-500">No sizes added yet</p>
                        <p className="text-[10px] text-gray-400 mt-1 max-w-[280px]">Enable specific sizes with individual stock, distributor price, and MRP.</p>
                      </div>
                    )}

                    {sizesList.length > 0 && (
                      <div className="pt-3.5 border-t border-gray-200 grid grid-cols-3 gap-3 text-center mt-1">
                        <div>
                          <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Total Stock</p>
                          <p className="text-xs font-semibold text-gray-900 mt-0.5">
                            {sizesList.reduce((acc, item) => acc + (item.stock || 0), 0)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Min Dist. Price</p>
                          <p className="text-xs font-semibold text-gray-900 mt-0.5">
                            {(() => { const p = sizesList.filter(s => s.distributorPrice > 0).map(s => s.distributorPrice); return p.length > 0 ? `₹${Math.min(...p)}` : '—' })()}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider">Min MRP</p>
                          <p className="text-xs font-semibold text-gray-900 mt-0.5">
                            {(() => { const p = sizesList.filter(s => s.customerPrice > 0).map(s => s.customerPrice); return p.length > 0 ? `₹${Math.min(...p)}` : '—' })()}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button type="submit" disabled={saving} className="w-full mt-6 bg-gray-900 hover:bg-gray-700 text-white text-sm font-semibold py-3 rounded-xl transition disabled:opacity-50">
                {saving ? "Saving..." : editing ? "Update Product" : "Add Product"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <MdDelete size={22} className="text-red-600" />
            </div>
            <h3 className="text-base font-bold text-gray-900 mb-1">Delete Product</h3>
            <p className="text-sm text-gray-500 mb-1">Are you sure you want to delete</p>
            <p className="text-sm font-semibold text-gray-900 mb-6">"{deletingProduct?.name}"?</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 border border-gray-200 text-gray-700 text-sm font-medium py-2.5 rounded-xl hover:bg-gray-50 transition">Cancel</button>
              <button onClick={confirmDelete} disabled={deleting} className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-semibold py-2.5 rounded-xl transition disabled:opacity-50">
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
