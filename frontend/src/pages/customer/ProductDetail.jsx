import { useParams, useNavigate } from "react-router-dom"
import { useState, useEffect, useMemo } from "react"
import {
  MdArrowBack, MdStorefront, MdFingerprint,
  MdShoppingCart, MdCheckCircle, MdShoppingBag, MdPerson, MdLogout, MdLogin, MdPersonAdd,
  MdAddShoppingCart, MdShoppingCartCheckout, MdReceipt,
  MdChevronLeft, MdChevronRight,
} from "react-icons/md"
import api from "../../services/api"
import toast from "react-hot-toast"
import { useCustomerCartStore } from "../../store/customerCartStore"

export default function CustomerProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [added, setAdded] = useState(false)

  // Safe fetch user details
  const user = useMemo(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "{}")
      return parsed || {}
    } catch {
      return {}
    }
  }, [])
  const token = localStorage.getItem("token")
  const isLoggedIn = !!((user?._id || user?.id) && token)

  // Cart
  const { cart, addToCart, updateQty, removeFromCart, itemCount, addWithQty } = useCustomerCartStore()
  const [qty, setQty] = useState(1)
  const [activeImgIdx, setActiveImgIdx] = useState(0)
  const [selectedSize, setSelectedSize] = useState("")
  const inCart = cart.find((i) => i._id === id && i.size === selectedSize)
  const cartCount = itemCount()

  const sizeObj = useMemo(() => {
    return product?.sizes?.find((s) => s.size === selectedSize)
  }, [product, selectedSize])

  const sizeStock = useMemo(() => {
    if (!product) return 0
    return sizeObj ? sizeObj.stock : product.stock
  }, [product, sizeObj])

  const allImages = useMemo(() => {
    if (product?.images && product.images.length > 0) return product.images
    if (product?.image) return [product.image]
    return []
  }, [product])

  useEffect(() => {
    api.get("/customers/catalog")
      .then((catalogRes) => {
        const all = catalogRes.data
        const found = all.find((p) => p._id === id)
        setProduct(found || null)
        setActiveImgIdx(0)
        if (found?.sizes && found.sizes.length > 0) {
          setSelectedSize(found.sizes[0].size)
        } else {
          setSelectedSize("")
        }
        const relatedList = all.filter((p) => p._id !== id)
        const sameCategory = relatedList.filter((p) => p.category === found?.category)
        setRelated(sameCategory.length > 0 ? sameCategory.slice(0, 4) : relatedList.slice(0, 4))
      })
      .catch(() => toast.error("Failed to load product details"))
      .finally(() => setLoading(false))

    if (isLoggedIn && user.role === "customer") {
      useCustomerCartStore.getState().fetchCartFromServer()
    }
  }, [id, isLoggedIn, user.role])

  const customerPrice = useMemo(() => {
    if (!product) return 0
    return Number((sizeObj && sizeObj.customerPrice > 0) ? sizeObj.customerPrice : (product.price || product.customerPrice)) || 0
  }, [product, sizeObj])

  const handleAddToCart = () => {
    if (!product) return
    if (sizeStock <= 0) return toast.error("This product/size is out of stock")

    // Check if total quantity (existing in cart + new qty) exceeds stock
    const inCart = cart.find((i) => i._id === product._id && i.size === selectedSize)
    const currentQty = inCart ? inCart.qty : 0
    if (currentQty + qty > sizeStock) {
      return toast.error(`Cannot order more than available stock (${sizeStock} units)`)
    }

    addWithQty({
      _id: product._id,
      name: product.name,
      image: product.images?.[0] || product.image,
      category: product.category,
      customerPrice: customerPrice,
      description: product.description,
      stock: sizeStock, // Include size stock inside cart item
      size: selectedSize || "",
      sizes: product.sizes || [],
    }, qty)
    setAdded(true)
    toast.success(`${product.name}${selectedSize ? ` (${selectedSize})` : ""} added to cart!`, { icon: "🛒" })
    setQty(1)
    setTimeout(() => setAdded(false), 1500)
  }

  const handleLogout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    toast.success("Logged out successfully")
    navigate("/")
    window.location.reload()
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-gray-500">Loading product details...</p>
        </div>
      </div>
    )
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50 text-gray-400 p-6">
        <p className="text-lg font-medium">Product not found</p>
        <button onClick={() => navigate("/")} className="mt-4 text-sm text-indigo-600 hover:text-indigo-800 font-semibold underline">
          Go to Storefront
        </button>
      </div>
    )
  }

  const catalogCode = `CST-${product._id.slice(-8).toUpperCase()}`

  const tabs = [
    { key: "catalog", label: "Catalog",   icon: MdStorefront },
    { key: "cart",    label: "Cart",      icon: MdShoppingCart, badge: cartCount },
    { key: "orders",  label: "My Orders", icon: MdReceipt },
    isLoggedIn && { key: "profile", label: "My Profile",   icon: MdPerson },
  ].filter(Boolean)

  return (
    <div className="min-h-screen bg-gray-50 pb-16 flex flex-col font-sans">
      
      {/* ── Navbar ── */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-40 mb-8 shrink-0">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          
          {/* Brand */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate("/")}>
            <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center text-white shrink-0 shadow-md">
              <MdStorefront size={20} />
            </div>
            <div>
              <span className="text-sm font-black text-gray-900 leading-none block">Levin Customz</span>
              <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5 block">Customer Portal</span>
            </div>
          </div>

          {/* Navigation Tab Pills */}
          <div className="flex bg-gray-100 p-0.5 rounded-xl border border-gray-200 gap-0.5 shadow-inner">
            {tabs.map(({ key, label, icon: Icon, badge }) => (
              <button
                key={key}
                onClick={() => navigate(key === "catalog" ? "/" : `/customer/${key}`)}
                className="px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 relative text-gray-500 hover:text-gray-950"
              >
                <Icon size={14} />
                <span className="hidden md:inline">{label}</span>
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-1 bg-rose-500 text-white text-[9px] w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold shadow-md border border-white">
                    {badge}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* User details */}
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-1.5 text-xs text-gray-700 bg-gray-50 border border-gray-100 px-2 py-1.5 sm:px-3.5 sm:py-2 rounded-xl font-bold max-w-[120px] sm:max-w-xs shrink-0">
                  <MdPerson size={15} className="text-indigo-500 shrink-0" />
                  <span className="truncate max-w-[80px] sm:max-w-[150px]">{user.name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-red-600 px-2 py-1.5 sm:px-3.5 sm:py-2 rounded-xl hover:bg-red-50 transition shrink-0"
                >
                  <MdLogout size={15} /> <span className="hidden xs:inline">Logout</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => navigate("/distributor/login")}
                  className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-2 rounded-xl border border-indigo-200 transition"
                >
                  <MdStorefront size={15} /> Distributor Portal
                </button>
                <button
                  onClick={() => navigate("/login")}
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-gray-950 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition"
                >
                  <MdLogin size={15} /> Sign In
                </button>
                <button
                  onClick={() => navigate("/customer/register")}
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 rounded-xl transition shadow-sm"
                >
                  <MdPersonAdd size={15} /> Register
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main product detail workspace */}
      <div className="max-w-4xl mx-auto px-6 w-full flex-1">
        {/* Back navigation */}
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2 text-sm font-semibold text-gray-500 hover:text-gray-950 transition-colors mb-6 group"
        >
          <MdArrowBack size={18} className="transform group-hover:-translate-x-1 transition-transform" />
          Back to Catalog
        </button>

        {/* ── Main Product Card ── */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden p-6 md:p-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

            {/* Image Section */}
            <div className="flex flex-col gap-4">
              <div className="relative bg-gray-50 rounded-2xl flex items-center justify-center p-6 min-h-64 border border-gray-100 overflow-hidden group">
                <div className="absolute inset-0 bg-gradient-to-tr from-indigo-50/20 to-transparent pointer-events-none" />
                {allImages.length > 0 ? (
                  <img
                    src={allImages[activeImgIdx]}
                    alt={`${product.name} - ${activeImgIdx + 1}`}
                    className="max-h-56 w-full object-contain transform group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-gray-300">
                    <MdShoppingBag size={64} />
                    <span className="text-xs font-semibold">No Image Available</span>
                  </div>
                )}

                {/* Arrow Navigation */}
                {allImages.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveImgIdx((prev) => (prev === 0 ? allImages.length - 1 : prev - 1))
                      }}
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-gray-700 shadow-md flex items-center justify-center hover:bg-white hover:scale-110 hover:shadow-lg transition-all z-10 border border-gray-100"
                      aria-label="Previous image"
                    >
                      <MdChevronLeft size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setActiveImgIdx((prev) => (prev === allImages.length - 1 ? 0 : prev + 1))
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-gray-700 shadow-md flex items-center justify-center hover:bg-white hover:scale-110 hover:shadow-lg transition-all z-10 border border-gray-100"
                      aria-label="Next image"
                    >
                      <MdChevronRight size={20} />
                    </button>
                  </>
                )}

                {/* Counter */}
                {allImages.length > 1 && (
                  <span className="absolute bottom-3 right-3 bg-gray-900/60 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
                    {activeImgIdx + 1} / {allImages.length}
                  </span>
                )}

                <span className={`absolute top-4 left-4 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm border z-10 ${
                  sizeStock <= 0
                    ? "bg-red-50 text-red-600 border-red-100"
                    : sizeStock <= 10
                      ? "bg-amber-50 text-amber-700 border-amber-100 animate-pulse"
                      : "bg-emerald-50 text-emerald-700 border-emerald-100"
                }`}>
                  {sizeStock <= 0 ? "Out of Stock" : sizeStock <= 10 ? `Low Stock · ${sizeStock} Left` : `In Stock · ${sizeStock} Units`}
                </span>
              </div>

              {/* Thumbnails */}
              {allImages.length > 1 && (
                <div className="flex gap-2 justify-center overflow-x-auto py-1">
                  {allImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImgIdx(idx)}
                      className={`w-12 h-12 rounded-xl border-2 overflow-hidden bg-white hover:border-indigo-400 transition shrink-0 p-1 flex items-center justify-center ${
                        activeImgIdx === idx ? "border-indigo-600 ring-2 ring-indigo-50" : "border-gray-200"
                      }`}
                    >
                      <img src={img} alt={`thumb-${idx}`} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Info Section */}
            <div className="flex flex-col justify-between">
              <div>
                <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-widest bg-indigo-50 px-2.5 py-1 rounded-full">
                  {product.category}
                </span>
                <h1 className="text-2xl font-extrabold text-gray-900 mt-4 leading-tight">{product.name}</h1>

                <div className="flex items-center gap-1.5 text-xs text-gray-400 font-bold uppercase tracking-wider mt-2.5">
                  <MdFingerprint size={15} className="text-indigo-400" />
                  <span>Code: {catalogCode}</span>
                </div>

                {product.description && (
                  <p className="text-sm text-gray-500 leading-relaxed mt-4 bg-gray-50 p-4 rounded-xl border border-gray-100/50">
                    {product.description}
                  </p>
                )}
              </div>

              {/* Price + Add to Cart */}
              <div className="mt-6 pt-6 border-t border-gray-100">
                <div className="flex items-end justify-between mb-5">
                  <div>
                    <span className="text-[10px] text-gray-400 font-extrabold uppercase tracking-wider block">Exclusive Retail Price</span>
                    <span className="text-3xl font-black text-gray-900 mt-0.5 block">₹{customerPrice?.toLocaleString()}</span>
                  </div>
                </div>

                {/* Cart Controls */}
                {sizeStock <= 0 ? (
                  <div className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gray-100 text-gray-400 font-bold text-sm cursor-not-allowed">
                    <MdShoppingCart size={18} /> Out of Stock
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Temporary Quantity Selector */}
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-gray-500 shrink-0">Select Quantity</span>
                      <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-white shadow-inner">
                        <button
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-100 font-bold transition text-lg shrink-0"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={sizeStock}
                          value={qty}
                          onChange={(e) => setQty(Math.max(1, Math.min(sizeStock, Number(e.target.value) || 1)))}
                          className="w-12 h-9 text-center text-xs font-black text-gray-900 border-x border-gray-200 focus:outline-none"
                        />
                        <button
                          onClick={() => setQty((q) => Math.min(sizeStock, q + 1))}
                          className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition text-lg shrink-0"
                        >
                          +
                        </button>
                      </div>
                      <span className="text-xs text-gray-400 font-medium">
                        = <span className="font-extrabold text-indigo-600">₹{(customerPrice * qty).toLocaleString()}</span>
                      </span>
                    </div>

                    {/* Size Selector (Horizontal Pills) */}
                    {product.sizes && product.sizes.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-xs font-bold text-gray-500 block">Select Size</span>
                        <div className="flex flex-wrap gap-2">
                          {product.sizes.map((sz) => {
                            const sizePrice = sz.customerPrice > 0 ? sz.customerPrice : (product.price || product.customerPrice)
                            return (
                              <button
                                key={sz.size}
                                type="button"
                                onClick={() => {
                                  setSelectedSize(sz.size)
                                  setQty(1)
                                }}
                                className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                                  selectedSize === sz.size
                                    ? "bg-indigo-600 text-white border-transparent shadow-md"
                                    : "bg-white border-gray-200 text-gray-700 hover:border-indigo-400"
                                }`}
                              >
                                {sz.size} (₹{sizePrice})
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {/* Already In Cart Status Display */}
                    {inCart && (
                      <div className="flex items-center justify-between bg-indigo-50/50 border border-indigo-100 rounded-2xl px-4 py-3 shadow-sm">
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-indigo-600 font-bold">In cart:</span>
                          <div className="flex items-center border border-indigo-200 rounded-xl overflow-hidden bg-white shadow-inner">
                            <button
                              onClick={() => {
                                if (inCart.qty <= 1) {
                                  removeFromCart(product._id, selectedSize)
                                } else {
                                  updateQty(product._id, selectedSize, inCart.qty - 1)
                                }
                              }}
                              className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 font-bold transition shrink-0"
                            >
                              −
                            </button>
                            <span className="text-xs font-black text-indigo-700 w-6 text-center">
                              {inCart.qty}
                            </span>
                            <button
                              onClick={() => {
                                if (inCart.qty >= sizeStock) {
                                  return toast.error("Maximum stock level reached")
                                }
                                updateQty(product._id, selectedSize, inCart.qty + 1)
                              }}
                              className="w-7 h-7 flex items-center justify-center text-indigo-600 hover:bg-indigo-50 font-bold transition shrink-0"
                            >
                              +
                            </button>
                          </div>
                        </div>
                        <span className="text-xs font-black text-indigo-700">
                          ₹{(customerPrice * inCart.qty).toLocaleString()}
                        </span>
                      </div>
                    )}

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <button
                        onClick={handleAddToCart}
                        className={`flex-1 flex items-center justify-center gap-2.5 py-3.5 rounded-2xl font-black text-xs md:text-sm transition shadow-md ${
                          added
                            ? "bg-emerald-500 text-white scale-95"
                            : "bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white hover:shadow-lg"
                        }`}
                      >
                        {added ? (
                          <>
                            <MdCheckCircle size={18} /> Added!
                          </>
                        ) : (
                          <>
                            <MdAddShoppingCart size={18} />
                            {qty > 1 ? `Add ${qty} items to Cart` : "Add to Cart"}
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => navigate("/", { state: { tab: "cart" } })}
                        className="flex items-center justify-center gap-2 px-4.5 py-3.5 rounded-2xl border border-gray-200 text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 hover:border-indigo-200 transition shadow-sm"
                        title="View Cart / Checkout"
                      >
                        <MdShoppingCartCheckout size={20} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* ── Related Products ── */}
        {related.length > 0 && (
          <div className="mt-14 border-t border-gray-200/80 pt-10">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-extrabold text-gray-900">Explore Related Products</h3>
                <p className="text-xs text-gray-400 mt-0.5">Other curated lighting solutions in the {product.category} category</p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {related.map((p) => {
                const relInCart = cart.find((i) => i._id === p._id)
                return (
                  <div
                    key={p._id}
                    className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md hover:border-indigo-100 transition-all duration-300 group flex flex-col h-full"
                  >
                    <div
                      className="h-32 bg-gray-50 flex items-center justify-center p-4 relative overflow-hidden shrink-0 cursor-pointer"
                      onClick={() => navigate(`/customer/product/${p._id}`)}
                    >
                      {(p.images?.[0] || p.image) ? (
                        <img
                          src={p.images?.[0] || p.image}
                          alt={p.name}
                          className="max-h-24 object-contain transform group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <MdShoppingBag size={28} className="text-gray-300" />
                      )}
                    </div>
                    <div className="p-4 flex flex-col justify-between flex-1">
                      <div
                        className="cursor-pointer"
                        onClick={() => navigate(`/customer/product/${p._id}`)}
                      >
                        <span className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider block">{p.category}</span>
                        <h4 className="text-xs font-bold text-gray-900 truncate mt-1 group-hover:text-indigo-600 transition-colors">{p.name}</h4>
                      </div>
                      <div className="mt-3 pt-2.5 border-t border-gray-50 flex items-center justify-between">
                        <p className="text-xs font-black text-gray-900">₹{p.price?.toLocaleString()}</p>
                        {relInCart ? (
                          <span className="text-[9px] font-bold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">In Cart</span>
                        ) : (
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              if (p.stock <= 0) return toast.error("Out of stock")
                              addToCart({
                                _id: p._id,
                                name: p.name,
                                image: p.images?.[0] || p.image,
                                category: p.category,
                                customerPrice: p.price,
                                description: p.description,
                              })
                              toast.success(`${p.name} added!`, { icon: "🛒" })
                            }}
                            className="text-[9px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-2 py-1 rounded-full transition"
                          >
                            + Cart
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
