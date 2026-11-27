import { useParams, useNavigate } from "react-router-dom"
import { useCartStore } from "../../store/cartStore"
import { useState, useEffect, useMemo } from "react"
import {
  MdArrowBack, MdAddShoppingCart, MdCheck,
  MdInventory, MdLocalOffer, MdStorefront, MdShoppingCartCheckout,
  MdChevronLeft, MdChevronRight,
} from "react-icons/md"
import api from "../../services/api"
import toast from "react-hot-toast"

export default function ProductDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { cart, updateQty, removeFromCart, addWithQty } = useCartStore()
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [product, setProduct] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeImgIdx, setActiveImgIdx] = useState(0)
  const [selectedSize, setSelectedSize] = useState("")

  const allImages = useMemo(() => {
    if (product?.images && product.images.length > 0) return product.images
    if (product?.image) return [product.image]
    return []
  }, [product])

  const sizeObj = useMemo(() => {
    return product?.sizes?.find((s) => s.size === selectedSize)
  }, [product, selectedSize])

  const sizeStock = useMemo(() => {
    if (!product) return 0
    return sizeObj ? (Number(sizeObj.stock) || 0) : (Number(product.stock) || 0)
  }, [product, sizeObj])

  useEffect(() => {
    api.get("/products")
      .then((res) => {
        const all = res.data
        const found = all.find((p) => p._id === id)
        setProduct(found || null)
        setActiveImgIdx(0)
        if (found?.sizes && found.sizes.length > 0) {
          setSelectedSize(found.sizes[0].size)
        } else {
          setSelectedSize("")
        }
        setRelated(all.filter((p) => p._id !== id).slice(0, 4))
      })
      .catch(() => toast.error("Failed to load product"))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) return <p className="text-sm text-gray-400 p-8">Loading...</p>

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center h-screen text-gray-400">
        <p className="text-lg font-medium">Product not found</p>
        <button onClick={() => navigate(-1)} className="mt-4 text-sm text-gray-900 underline">Go back</button>
      </div>
    )
  }

  const inCart = cart.find((i) => i._id === product._id && i.size === selectedSize)
  const isLowStock = sizeStock > 0 && sizeStock < 30
  const isOutOfStock = sizeStock === 0
  const distributorPrice = Number((product.sizes && product.sizes.length > 0 && sizeObj && sizeObj.distributorPrice > 0)
    ? sizeObj.distributorPrice
    : product.distributorPrice) || 0
  const customerPrice = Number((product.sizes && product.sizes.length > 0 && sizeObj && sizeObj.customerPrice > 0)
    ? sizeObj.customerPrice
    : product.customerPrice) || 0
  const margin = customerPrice - distributorPrice
  const marginPct = customerPrice > 0 ? Math.round((margin / customerPrice) * 100) : 0

  const handleAdd = () => {
    if (!product) return
    if (sizeStock <= 0) return toast.error("This product/size is out of stock")

    const currentQty = inCart ? inCart.qty : 0
    if (currentQty + qty > sizeStock) {
      return toast.error(`Cannot order more than available stock (${sizeStock} units)`)
    }

    addWithQty({ ...product, stock: sizeStock, size: selectedSize || "" }, qty)
    setAdded(true)
    setQty(1)
    setTimeout(() => setAdded(false), 1500)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 py-8">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-sm text-gray-500 hover:text-gray-900 transition mb-8">
          <MdArrowBack size={18} /> Back to Catalog
        </button>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-2">
            {/* Image Section */}
            <div className="flex flex-col gap-3 p-8 bg-gray-50">
              <div className="relative flex items-center justify-center min-h-[280px] bg-white rounded-xl border border-gray-100 overflow-hidden group p-4">
                {allImages.length > 0 ? (
                  <img
                    src={allImages[activeImgIdx]}
                    alt={`${product.name} - ${activeImgIdx + 1}`}
                    className="max-h-64 w-full object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-gray-300">
                    <MdStorefront size={48} />
                    <span className="text-xs">No Image Available</span>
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
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 text-gray-700 shadow-md flex items-center justify-center hover:scale-110 transition z-10"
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
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/95 text-gray-700 shadow-md flex items-center justify-center hover:scale-110 transition z-10"
                      aria-label="Next image"
                    >
                      <MdChevronRight size={20} />
                    </button>
                  </>
                )}

                {/* Counter */}
                {allImages.length > 1 && (
                  <span className="absolute bottom-2 right-2 bg-gray-900/70 text-white text-[10px] font-bold px-2 py-0.5 rounded-full z-10">
                    {activeImgIdx + 1} / {allImages.length}
                  </span>
                )}

                <span className={`absolute top-4 left-4 text-xs font-semibold px-3 py-1 rounded-full z-10 ${
                  isOutOfStock ? "bg-red-600 text-white" : isLowStock ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700"
                }`}>
                  {isOutOfStock ? "Out of Stock" : isLowStock ? `Low Stock · ${sizeStock} left` : `In Stock · ${sizeStock} units`}
                </span>
              </div>

              {/* Thumbnails */}
              {allImages.length > 1 && (
                <div className="flex gap-2 justify-center overflow-x-auto py-1">
                  {allImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImgIdx(idx)}
                      className={`w-12 h-12 rounded-lg border-2 overflow-hidden bg-white hover:border-indigo-400 transition shrink-0 p-1 flex items-center justify-center ${
                        activeImgIdx === idx ? "border-indigo-600 ring-2 ring-indigo-50" : "border-gray-200"
                      }`}
                    >
                      <img src={img} alt={`thumb-${idx}`} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Details */}
            <div className="p-8 flex flex-col">
              <p className="text-xs font-medium text-gray-400 uppercase tracking-widest mb-2">{product.category}</p>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">{product.name}</h2>

              {product.description && (
                <p className="text-sm text-gray-500 leading-relaxed mb-5">{product.description}</p>
              )}

              <div className="bg-gray-50 rounded-xl p-4 mb-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-500">
                    <MdLocalOffer size={16} />
                    <span className="text-sm">Distributor Price</span>
                  </div>
                  <p className="text-2xl font-bold text-gray-900">₹{distributorPrice}</p>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-500">
                    <MdStorefront size={16} />
                    <span className="text-sm">Customer MRP</span>
                  </div>
                  <p className="text-sm text-gray-400 line-through">₹{customerPrice}</p>
                </div>
                <div className="border-t border-gray-200 pt-3 flex items-center justify-between">
                  <span className="text-sm text-gray-500">Your Margin</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-green-600">₹{margin}</span>
                    <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">{marginPct}%</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-6">
                <MdInventory size={16} className="text-gray-400" />
                <span className="text-sm text-gray-500">Stock Available:</span>
                <span className={`text-sm font-semibold ${isOutOfStock ? "text-red-600" : isLowStock ? "text-orange-600" : "text-gray-900"}`}>
                  {sizeStock} units
                </span>
              </div>

              {/* Size Selector */}
              {product.sizes && product.sizes.length > 0 && (
                <div className="mb-6">
                  <span className="text-xs font-bold text-gray-500 block mb-2">Select Size</span>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((sz) => (
                      <button
                        key={sz.size}
                        type="button"
                        onClick={() => {
                          setSelectedSize(sz.size)
                          setQty(1)
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
                          selectedSize === sz.size
                            ? "bg-gray-900 text-white border-transparent shadow-sm"
                            : "bg-white border-gray-200 text-gray-700 hover:border-gray-400"
                        }`}
                      >
                        {sz.size} (Stock: {sz.stock})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-auto space-y-3">
                {!isOutOfStock && (
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-gray-500 shrink-0">Quantity</span>
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden">
                      <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition text-lg font-bold">−</button>
                      <input type="number" min={1} max={sizeStock} value={qty} onChange={(e) => setQty(Math.max(1, Math.min(sizeStock, Number(e.target.value) || 1)))} className="w-12 h-9 text-center text-sm font-bold text-gray-900 border-x border-gray-200 focus:outline-none" />
                      <button onClick={() => setQty((q) => Math.min(sizeStock, q + 1))} className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-100 transition text-lg font-bold">+</button>
                    </div>
                    <span className="text-sm text-gray-400">= <span className="font-semibold text-gray-900">₹{(distributorPrice * qty).toLocaleString()}</span></span>
                  </div>
                )}

                {inCart && (
                  <div className="flex items-center justify-between bg-gray-50 border border-gray-100 rounded-lg px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500">In cart:</span>
                      <div className="flex items-center gap-2">
                        <button onClick={() => inCart.qty <= 1 ? removeFromCart(product._id, selectedSize) : updateQty(product._id, selectedSize, inCart.qty - 1)} className="w-6 h-6 rounded bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-sm font-bold transition">−</button>
                        <span className="text-sm font-bold text-gray-900 w-5 text-center">{inCart.qty}</span>
                        <button onClick={() => {
                          if (inCart.qty >= sizeStock) {
                            return toast.error("Maximum stock level reached")
                          }
                          updateQty(product._id, selectedSize, inCart.qty + 1)
                        }} className="w-6 h-6 rounded bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-sm font-bold transition">+</button>
                      </div>
                    </div>
                    <span className="text-sm font-bold text-gray-900">₹{(distributorPrice * inCart.qty).toLocaleString()}</span>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={handleAdd}
                    disabled={isOutOfStock}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition ${
                      isOutOfStock ? "bg-gray-100 text-gray-400 cursor-not-allowed" : added ? "bg-green-600 text-white" : "bg-gray-900 text-white hover:bg-gray-700"
                    }`}
                  >
                    {added ? <MdCheck size={18} /> : <MdAddShoppingCart size={18} />}
                    {added ? "Added to Cart" : isOutOfStock ? "Out of Stock" : `Add ${qty > 1 ? qty + " items" : "to Cart"}`}
                  </button>
                  <button onClick={() => navigate("/distributor/cart")} className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-900 hover:text-white hover:border-gray-900 transition">
                    <MdShoppingCartCheckout size={20} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="mt-10">
            <h3 className="text-base font-semibold text-gray-900 mb-4">More Products</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {related.map((p) => (
                <div key={p._id} onClick={() => navigate(`/distributor/product/${p._id}`)} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden cursor-pointer hover:shadow-md transition hover:-translate-y-0.5">
                  {(p.images?.[0] || p.image) && <img src={p.images?.[0] || p.image} alt={p.name} className="w-full h-28 object-cover bg-gray-50" />}
                  <div className="p-3">
                    <p className="text-xs font-semibold text-gray-900 truncate">{p.name}</p>
                    <p className="text-sm font-bold text-gray-900 mt-1">₹{p.distributorPrice}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
