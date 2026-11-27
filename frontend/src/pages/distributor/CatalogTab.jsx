import { useState, useMemo, useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { useCartStore } from "../../store/cartStore"
import { MdSearch, MdAddShoppingCart, MdFilterList } from "react-icons/md"
import api from "../../services/api"
import toast from "react-hot-toast"

export default function CatalogTab() {
  const { cart, addToCart, updateQty, removeFromCart } = useCartStore()
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [activeCategory, setActiveCategory] = useState("All")
  const [selectedSizes, setSelectedSizes] = useState({})

  useEffect(() => {
    api.get("/products")
      .then((res) => setProducts(res.data))
      .catch(() => toast.error("Failed to load products"))
      .finally(() => setLoading(false))
  }, [])

  const categories = useMemo(() => ["All", ...new Set(products.map((p) => p.category))], [products])

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.category.toLowerCase().includes(search.toLowerCase())
      const matchCategory = activeCategory === "All" || p.category === activeCategory
      return matchSearch && matchCategory
    })
  }, [search, activeCategory, products])

  const handleAdd = (e, product, selectedSize) => {
    e.stopPropagation()
    const sizeObj = product.sizes?.find((s) => s.size === selectedSize);
    const sizeStock = sizeObj ? sizeObj.stock : product.stock;
    if (sizeStock <= 0) return toast.error("This product/size is out of stock")
    addToCart({ ...product, size: selectedSize || "" })
  }

  const handleInc = (e, id, selectedSize, qty) => {
    e.stopPropagation()
    updateQty(id, selectedSize, qty + 1)
  }

  const handleDec = (e, id, selectedSize, qty) => {
    e.stopPropagation()
    if (qty <= 1) removeFromCart(id, selectedSize)
    else updateQty(id, selectedSize, qty - 1)
  }

  if (loading) return <p className="text-sm text-gray-400">Loading products...</p>

  return (
    <div>
      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <MdSearch size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="Search products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition bg-white"
          />
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <MdFilterList size={16} className="text-gray-400 shrink-0" />
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`text-xs font-medium px-3 py-1.5 rounded-full border transition whitespace-nowrap ${
                activeCategory === cat
                  ? "bg-gray-900 text-white border-gray-900"
                  : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-400 mb-4">
        {filtered.length} product{filtered.length !== 1 ? "s" : ""} found
      </p>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-48 text-gray-400">
          <p className="text-base font-medium">No products found</p>
          <p className="text-sm mt-1">Try a different search or category</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((p) => {
            const selectedSize = selectedSizes[p._id] || (p.sizes && p.sizes.length > 0 ? p.sizes[0].size : "")
            const inCart = cart.find((i) => i._id === p._id && i.size === selectedSize)
            const sizeObj = p.sizes?.find((s) => s.size === selectedSize)
            const sizeStock = sizeObj ? (Number(sizeObj.stock) || 0) : (Number(p.stock) || 0)
            const isLowStock = sizeStock > 0 && sizeStock < 30
            const isOutOfStock = sizeStock === 0

            const distributorPrice = Number((p.sizes && p.sizes.length > 0 && sizeObj && sizeObj.distributorPrice > 0)
              ? sizeObj.distributorPrice
              : p.distributorPrice) || 0
            const customerPrice = Number((p.sizes && p.sizes.length > 0 && sizeObj && sizeObj.customerPrice > 0)
              ? sizeObj.customerPrice
              : p.customerPrice) || 0

            return (
              <div
                key={p._id}
                onClick={() => navigate(`/distributor/product/${p._id}`)}
                className={`bg-white rounded-xl border shadow-sm overflow-hidden flex flex-col cursor-pointer transition hover:shadow-md hover:-translate-y-0.5 ${
                  isOutOfStock ? "opacity-60 border-gray-100" : "border-gray-100"
                }`}
              >
                <div className="relative bg-gray-50">
                  <div className="aspect-square overflow-hidden">
                    <img
                      src={p.images?.[0] || p.image}
                      alt={p.name}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.target.onerror = null; e.target.src = "https://placehold.co/300x300?text=No+Image" }}
                    />
                  </div>
                  <span className={`absolute top-2 right-2 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isOutOfStock ? "bg-red-600 text-white" : isLowStock ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"
                  }`}>
                    {isOutOfStock ? "Out of Stock" : isLowStock ? `Low · ${sizeStock}` : `${sizeStock} in stock`}
                  </span>
                </div>

                <div className="p-4 flex flex-col flex-1">
                  <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-1">{p.category}</p>
                  <h2 className="text-sm font-semibold text-gray-900 mb-3 leading-snug">{p.name}</h2>

                  {/* Size selector dropdown */}
                  {p.sizes && p.sizes.length > 0 && (
                    <div className="mb-2" onClick={(e) => e.stopPropagation()}>
                      <label className="block text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1">Select Size</label>
                      <select
                        value={selectedSize}
                        onChange={(e) => setSelectedSizes((prev) => ({ ...prev, [p._id]: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white font-medium text-gray-700 cursor-pointer animate-fadeIn"
                      >
                        {p.sizes.map((s) => (
                          <option key={s.size} value={s.size}>{s.size} (Stock: {s.stock})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="flex items-end gap-2 mb-4 mt-auto">
                    <div>
                      <p className="text-[10px] text-gray-400 mb-0.5">Distributor Price</p>
                      <p className="text-lg font-bold text-gray-900">₹{distributorPrice}</p>
                    </div>
                    <div className="mb-0.5">
                      <p className="text-[10px] text-gray-400 mb-0.5">MRP</p>
                      <p className="text-xs text-gray-400 line-through">₹{customerPrice}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] bg-blue-50 text-blue-600 font-medium px-2 py-0.5 rounded-full shrink-0">
                      Margin ₹{customerPrice - distributorPrice}
                    </span>

                    {inCart ? (
                      <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 bg-gray-900 rounded-lg overflow-hidden">
                        <button onClick={(e) => handleDec(e, p._id, selectedSize, inCart.qty)} className="w-7 h-7 flex items-center justify-center text-white hover:bg-gray-700 transition text-base font-bold">−</button>
                        <span className="text-white text-xs font-bold w-6 text-center">{inCart.qty}</span>
                        <button onClick={(e) => {
                          if (inCart.qty >= sizeStock) return toast.error("Maximum stock level reached")
                          handleInc(e, p._id, selectedSize, inCart.qty)
                        }} className="w-7 h-7 flex items-center justify-center text-white hover:bg-gray-700 transition text-base font-bold">+</button>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => handleAdd(e, p, selectedSize)}
                        disabled={isOutOfStock}
                        className={`flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg transition ${
                          isOutOfStock ? "bg-gray-100 text-gray-400 cursor-not-allowed" : "bg-gray-900 text-white hover:bg-gray-700"
                        }`}
                      >
                        <MdAddShoppingCart size={13} />
                        Add
                      </button>
                    )}
                  </div>

                  {inCart && (
                    <p className="text-[10px] text-gray-400 text-right mt-1.5">
                      Subtotal: <span className="font-semibold text-gray-700">₹{(p.distributorPrice * inCart.qty).toLocaleString()}</span>
                    </p>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
