import { useState, useEffect } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import { useCartStore } from "../../store/cartStore"
import api from "../../services/api"
import toast from "react-hot-toast"
import qrCodeImg from "../../assets/gp qr image.png"
import {
  MdShoppingCartCheckout, MdDelete, MdArrowBack,
  MdArrowForward, MdUploadFile, MdCheck, MdAccessTime, MdBlock,
  MdAccountBalance, MdQrCode2, MdPayment, MdPhone, MdEmail,
} from "react-icons/md"

const STEPS_CHECK = ["Cart", "Payment Mode", "Cheque Details", "Upload Cheque", "Order Placed"]
const STEPS_ONLINE = ["Cart", "Payment Mode", "Scan & Pay", "Order Placed"]

function StepBar({ current, mode, onStepClick }) {
  const STEPS = mode === "online" ? STEPS_ONLINE : STEPS_CHECK
  const isFinalStep = (mode === "online" && current === 3) || (mode === "check" && current === 4);
  return (
    <div className="flex items-center gap-0 mb-8">
      {STEPS.map((label, i) => {
        const done = i < current && !isFinalStep
        const active = i === current
        return (
          <div key={label} className="flex items-center flex-1 last:flex-none">
            <div
              onClick={() => done && onStepClick && onStepClick(i)}
              className={`flex flex-col items-center gap-1 ${done && onStepClick ? "cursor-pointer group" : ""}`}
            >
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${done ? "bg-gray-900 text-white group-hover:bg-gray-800" : active ? "bg-gray-900 text-white ring-4 ring-gray-200" : "bg-gray-100 text-gray-400"
                }`}>
                {done ? <MdCheck size={14} /> : i + 1}
              </div>
              <span className={`text-[10px] font-medium whitespace-nowrap ${active ? "text-gray-900" : "text-gray-400 group-hover:text-gray-600"}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 mb-4 ${i < current ? "bg-gray-900" : "bg-gray-200"}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function CartTab() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    cart,
    updateQty,
    removeFromCart,
    clearCart,
    total,
    hydrated,
    checkoutStep: storeStep,
    setCheckoutStep: setStoreStep,
    chequeNumber,
    setChequeNumber,
    bankName,
    setBankName,
    chequeFile,
    setChequeFile,
    paymentMode,
    setPaymentMode,
  } = useCartStore()

  // Use URL parameter for the step, or fallback to store state
  const urlStepStr = searchParams.get("step")
  const step = urlStepStr !== null ? Number(urlStepStr) : storeStep

  const handleStepChange = (newStep) => {
    setSearchParams({ step: String(newStep) })
    setStoreStep(newStep)
  }

  // Keep store's step in sync with the URL parameter if it changes (e.g. browser back/forward buttons)
  useEffect(() => {
    if (urlStepStr !== null) {
      const parsed = Number(urlStepStr)
      if (!isNaN(parsed) && parsed !== storeStep) {
        setStoreStep(parsed)
      }
    }
  }, [urlStepStr, storeStep, setStoreStep])

  // If URL step is missing, initialize it once hydration completes
  useEffect(() => {
    if (urlStepStr === null && hydrated) {
      setSearchParams({ step: String(step) }, { replace: true })
    }
  }, [urlStepStr, step, hydrated, setSearchParams])

  const [errors, setErrors] = useState({})
  const [placedOrder, setPlacedOrder] = useState(null)
  const [pendingOrder, setPendingOrder] = useState(null)
  const [placing, setPlacing] = useState(false)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [chequeDate, setChequeDate] = useState("")
  const [chequeAmount, setChequeAmount] = useState("")
  const [ocrLoading, setOcrLoading] = useState(false)

  useEffect(() => {
    if (!chequeFile) { 
      setPreviewUrl(null); 
      setChequeDate("");
      setChequeAmount("");
      return;
    }
    const url = URL.createObjectURL(chequeFile)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [chequeFile])

  const handleOcrProcess = async (file) => {
    if (!file) return
    setOcrLoading(true)
    const toastId = toast.loading("Scanning cheque with AI...")
    try {
      const formData = new FormData()
      formData.append("chequeImage", file)
      const { data } = await api.post("/orders/ocr", formData)
      
      if (data.chequeNumber) setChequeNumber(data.chequeNumber)
      if (data.bankName) setBankName(data.bankName)
      if (data.chequeDate) setChequeDate(data.chequeDate)
      if (data.chequeAmount) setChequeAmount(data.chequeAmount)
      
      toast.success("Cheque scanned successfully! Review and edit details below.", { id: toastId })
    } catch (err) {
      console.error("AI Cheque scan failed:", err)
      toast.error("Auto-scan failed. You can still enter details manually below.", { id: toastId })
    } finally {
      setOcrLoading(false)
    }
  }

  // Safeguard: If the cart becomes empty and hydration has finished, reset step to 0
  useEffect(() => {
    const lastStep = paymentMode === "online" ? 3 : 4
    if (hydrated && cart.length === 0 && step !== lastStep && step !== 0) {
      handleStepChange(0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length, hydrated, step, paymentMode])

  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token) return
    api.get("/orders/mine")
      .then((res) => {
        const pending = res.data.find((o) => o.status === "Pending Verification")
        setPendingOrder(pending || null)
      })
      .catch(() => { })
  }, [step])

  const orderTotal = total()
  const itemCount = cart.reduce((s, i) => s + i.qty, 0)

  const validateCheckout = () => {
    const e = {}
    if (!chequeNumber.trim()) e.chequeNumber = "Cheque number is required."
    if (!bankName.trim()) e.bankName = "Bank name is required."
    setErrors(e)
    return Object.keys(e).length === 0
    // amazonq-ignore-next-line
  }

  const validateUpload = () => {
    const e = {}
    if (!chequeFile) e.chequeFile = "Please upload your cheque image."
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSelectOnlinePayment = async () => {
    setPaymentMode("online")
    handleStepChange(2)
    try {
      const rawUser = localStorage.getItem("user")
      const user = rawUser ? JSON.parse(rawUser) : null
      const userName = user?.name || "Distributor"
      const userShop = user?.shopName ? ` (${user.shopName})` : ""
      await api.post("/notifications", {
        type: "info",
        title: "Instant Scan Clicked",
        message: `Distributor "${userName}"${userShop} clicked Pay Online / Instant Scan for ₹${orderTotal.toLocaleString()}.`,
        path: "/admin/distributor-orders"
      })
    } catch (err) {
      console.error("Failed to send notification to admin:", err)
    }
  }

  const handlePlaceOrder = async (mode) => {
    if (mode === "check" && !validateUpload()) return
    setPlacing(true)
    try {
      const formData = new FormData()
      formData.append("products", JSON.stringify(cart))
      formData.append("totalAmount", orderTotal)
      formData.append("paymentMode", mode)

      if (mode === "check") {
        formData.append("chequeNumber", chequeNumber)
        formData.append("bankName", bankName)
        formData.append("chequeDate", chequeDate)
        formData.append("chequeAmount", chequeAmount || orderTotal)
        formData.append("chequeImage", chequeFile)
      } else if (mode === "online" && chequeFile) {
        formData.append("chequeImage", chequeFile)
      }

      const res = await api.post("/orders", formData)
      setPlacedOrder(res.data)
      clearCart()
      const lastStep = mode === "online" ? 3 : 4
      handleStepChange(lastStep)
      // Clear persistent checkout states from cache immediately
      localStorage.removeItem("checkoutStep")
      localStorage.removeItem("chequeNumber")
      localStorage.removeItem("bankName")
      localStorage.removeItem("paymentMode")
      setTimeout(() => {
        handleStepChange(0)
        setChequeNumber("")
        setBankName("")
        setChequeFile(null)
        setPaymentMode("check")
        setPlacedOrder(null)
        navigate("/distributor/orders")
      }, 3500)
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to place order")
    } finally {
      setPlacing(false)
    }
  }

  // QR code URL — from env or placeholder
  const qrCodeUrl = import.meta.env.VITE_QR_CODE_URL || qrCodeImg

  /* ── Step 0: Cart ── */
  if (step === 0) {
    if (cart.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-64 text-gray-400 gap-2">
          <MdShoppingCartCheckout size={44} className="text-gray-200" />
          <p className="text-base font-medium text-gray-500">Your cart is empty</p>
          <p className="text-sm">Browse the catalog and add products</p>
        </div>
      )
    }

    if (pendingOrder) {
      return (
        <div className="max-w-lg">
          <StepBar current={0} mode={paymentMode} onStepClick={handleStepChange} />
          <div className="bg-white rounded-xl border border-orange-200 shadow-sm p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto">
              <MdBlock size={30} className="text-orange-500" />
            </div>
            <h3 className="text-lg font-bold text-gray-900">Order Blocked</h3>
            <p className="text-sm text-gray-500">
              You have a pending order awaiting admin verification.<br />
              You cannot place a new order until it is approved.
            </p>
            <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 text-left space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Order ID</span>
                <span className="font-semibold text-gray-900">#{pendingOrder.id}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Amount</span>
                <span className="font-semibold text-gray-900">₹{pendingOrder.totalAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Payment</span>
                <span className="font-semibold text-gray-900">
                  {pendingOrder.paymentMode === "online" ? "Online" : `${pendingOrder.chequeNumber} · ${pendingOrder.bankName}`}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Status</span>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-orange-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-pulse inline-block" />
                  Pending Verification
                </span>
              </div>
            </div>
            <button
              onClick={() => navigate("/distributor/orders")}
              className="w-full border border-gray-200 text-gray-700 text-sm font-medium py-2.5 rounded-lg hover:bg-gray-50 transition"
            >
              View My Orders
            </button>
          </div>
        </div>
      )
    }

    return (
      <div className="max-w-3xl">
        <StepBar current={0} mode={paymentMode} onStepClick={handleStepChange} />

        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-gray-700">
            {itemCount} item{itemCount !== 1 ? "s" : ""}
          </p>
          <button onClick={clearCart} className="text-xs text-red-400 hover:text-red-600 font-medium transition">
            Clear all
          </button>
        </div>

        {/* Items */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden mb-4">
          {cart.map((item, i) => (
            <div key={`${item._id}-${item.size}`} className={`flex items-center gap-4 p-4 ${i !== cart.length - 1 ? "border-b border-gray-50" : ""}`}>
              <img src={item.images?.[0] || item.image} alt={item.name} className="w-14 h-14 rounded-xl object-cover bg-gray-100 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-900 truncate">
                  {item.name} {item.size && <span className="text-indigo-600 font-bold">({item.size})</span>}
                </p>
                <p className="text-xs text-gray-400">{item.category}</p>
                <p className="text-xs text-gray-500 mt-0.5">₹{item.distributorPrice} × {item.qty}</p>
              </div>
              <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden shrink-0">
                <button onClick={() => updateQty(item._id, item.size, item.qty - 1)} className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 font-bold text-base transition">−</button>
                {(() => {
                  const sizeObj = item.sizes?.find((s) => s.size === item.size)
                  const sizeStock = sizeObj ? (sizeObj.stock || 0) : (item.stock || 0)
                  return (
                    <>
                      <input
                        type="number" min={1} value={item.qty}
                        onChange={(e) => {
                          const val = Number(e.target.value) || 1
                          if (val > sizeStock) {
                            toast.error(`Only ${sizeStock} units in stock`)
                            updateQty(item._id, item.size, sizeStock)
                          } else {
                            updateQty(item._id, item.size, Math.max(1, val))
                          }
                        }}
                        className="w-10 h-8 text-center text-sm font-bold text-gray-900 border-x border-gray-200 focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          if (item.qty >= sizeStock) {
                            return toast.error("Maximum stock level reached")
                          }
                          updateQty(item._id, item.size, item.qty + 1)
                        }}
                        className="w-8 h-8 flex items-center justify-center text-gray-500 hover:bg-gray-100 font-bold text-base transition"
                      >
                        +
                      </button>
                    </>
                  )
                })()}
              </div>
              <p className="w-20 text-right text-sm font-bold text-gray-900 shrink-0">
                ₹{(item.distributorPrice * item.qty).toLocaleString()}
              </p>
              <button onClick={() => removeFromCart(item._id, item.size)} className="text-gray-300 hover:text-red-500 transition ml-1">
                <MdDelete size={18} />
              </button>
            </div>
          ))}

          {/* Total row */}
          <div className="flex justify-between items-center px-4 py-3 bg-gray-50 border-t border-gray-100">
            <span className="text-sm font-semibold text-gray-700">Order Total</span>
            <span className="text-lg font-bold text-gray-900">₹{orderTotal.toLocaleString()}</span>
          </div>
        </div>

        <button
          onClick={() => handleStepChange(1)}
          className="w-full bg-gray-900 hover:bg-gray-700 text-white text-sm font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2"
        >
          Proceed to Checkout <MdArrowForward size={18} />
        </button>
      </div>
    )
  }

  /* ── Step 1: Choose Payment Mode ── */
  if (step === 1) {
    return (
      <div className="max-w-3xl">
        <StepBar current={1} mode={paymentMode} onStepClick={handleStepChange} />

        <div className="mb-6">
          <h3 className="text-base font-bold text-gray-900">Choose Payment Method</h3>
          <p className="text-sm text-gray-400 mt-1">Select how you'd like to pay for this order</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {/* Check Payment Card */}
          <button
            onClick={() => { setPaymentMode("check"); handleStepChange(2) }}
            className={`relative bg-white rounded-2xl border-2 p-6 text-left transition-all hover:shadow-md group ${paymentMode === "check" ? "border-gray-900 shadow-md" : "border-gray-200 hover:border-gray-400"
              }`}
          >
            <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <MdAccountBalance size={24} className="text-amber-600" />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Pay by Cheque</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              Enter cheque details and upload a scanned copy for admin verification.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-amber-700 bg-amber-50 rounded-lg px-3 py-1.5 w-fit">
              <MdUploadFile size={14} /> Upload Required
            </div>
          </button>

          {/* Online Payment Card */}
          <button
            onClick={handleSelectOnlinePayment}
            className={`relative bg-white rounded-2xl border-2 p-6 text-left transition-all hover:shadow-md group ${paymentMode === "online" ? "border-gray-900 shadow-md" : "border-gray-200 hover:border-gray-400"
              }`}
          >
            <div className="w-12 h-12 rounded-xl bg-indigo-50 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <MdQrCode2 size={24} className="text-indigo-600" />
            </div>
            <h4 className="text-sm font-bold text-gray-900 mb-1">Pay Online (UPI/QR)</h4>
            <p className="text-xs text-gray-500 leading-relaxed">
              Scan a QR code to pay online. Admin will verify your payment and approve the order.
            </p>
            <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-lg px-3 py-1.5 w-fit">
              <MdQrCode2 size={14} /> Instant Scan
            </div>
          </button>
        </div>

        {/* Order summary pill */}
        <div className="flex items-center justify-between bg-gray-50 rounded-xl px-5 py-3 border border-gray-100 mb-4">
          <div className="text-sm text-gray-500">
            <span className="font-semibold text-gray-900">{itemCount} item{itemCount !== 1 ? "s" : ""}</span>
          </div>
          <span className="text-base font-bold text-gray-900">₹{orderTotal.toLocaleString()}</span>
        </div>

        <button onClick={() => handleStepChange(0)} className="flex items-center gap-2 px-5 py-3 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
          <MdArrowBack size={16} /> Back to Cart
        </button>
      </div>
    )
  }

  /* ── CHECK MODE: Step 2 — Upload Cheque ── */
  if (step === 2 && paymentMode === "check") {
    return (
      <div className="max-w-3xl">
        <StepBar current={2} mode="check" onStepClick={handleStepChange} />

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-5 max-w-lg mx-auto">
          <div>
            <h3 className="text-base font-bold text-gray-900">Upload Cheque Photo</h3>
            <p className="text-sm text-gray-400 mt-1">Please upload a clear photo of your cheque leaf first. Our AI will automatically attempt to extract details from it.</p>
          </div>

          {/* Upload area */}
          <div>
            <label className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl px-6 py-8 cursor-pointer transition ${errors.chequeFile ? "border-red-400 bg-red-50" : chequeFile ? "border-green-400 bg-green-50" : "border-gray-200 hover:border-gray-400 bg-gray-50"
              }`}>
              {chequeFile ? (
                <>
                  <img
                    src={previewUrl}
                    alt="cheque preview"
                    className="w-full max-h-48 object-contain rounded-lg"
                  />
                  <p className="text-xs text-green-600 font-medium">{chequeFile.name} · Click to change</p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
                    <MdUploadFile size={24} className="text-gray-400" />
                  </div>
                  <p className="text-sm font-semibold text-gray-600">Click to upload cheque photo</p>
                  <p className="text-xs text-gray-400">JPG, PNG or PDF · Max 5MB</p>
                </>
              )}
              <input
                type="file" accept="image/*,.pdf" className="hidden"
                onChange={(e) => {
                  const file = e.target.files[0]
                  if (file) {
                    setChequeFile(file)
                    setErrors((p) => ({ ...p, chequeFile: "" }))
                    handleOcrProcess(file)
                  }
                }}
              />
            </label>
            {errors.chequeFile && <p className="mt-2 text-xs text-red-500">{errors.chequeFile}</p>}
          </div>

          {ocrLoading && (
            <div className="flex items-center justify-center gap-2.5 text-sm text-indigo-600 font-bold bg-indigo-50/50 rounded-xl p-3 border border-indigo-100 animate-pulse">
              <span className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              AI is scanning your cheque...
            </div>
          )}

          {chequeFile && !ocrLoading && (
            <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 rounded-xl p-3.5 text-xs font-semibold flex items-center gap-1.5 animate-fadeIn">
              <span>✓</span> Cheque uploaded and scanned successfully! Click Next to verify details.
            </div>
          )}
        </div>

        <div className="flex gap-3 mt-6 max-w-lg mx-auto">
          <button onClick={() => handleStepChange(1)} className="flex items-center gap-2 px-5 py-3 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
            <MdArrowBack size={16} /> Back
          </button>
          <button
            disabled={!chequeFile || ocrLoading}
            onClick={() => handleStepChange(3)}
            className="flex-1 bg-gray-900 hover:bg-gray-700 disabled:opacity-50 text-white text-sm font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2"
          >
            Next: Verify Details <MdArrowForward size={18} />
          </button>
        </div>
      </div>
    )
  }

  /* ── CHECK MODE: Step 3 — Verify Details ── */
  if (step === 3 && paymentMode === "check") {
    return (
      <div className="max-w-3xl">
        <StepBar current={3} mode="check" onStepClick={handleStepChange} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

          {/* Left Panel: Preview uploaded cheque for easy reference */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">Cheque Reference</h3>
            {previewUrl ? (
              <div className="border border-gray-150 rounded-xl overflow-hidden bg-gray-50 p-2 shadow-inner">
                <img
                  src={previewUrl}
                  alt="Cheque Reference"
                  className="w-full max-h-64 object-contain rounded-lg shadow-sm"
                />
              </div>
            ) : (
              <p className="text-xs text-gray-400">No cheque uploaded yet.</p>
            )}

            {/* Brief order summary */}
            <div className="border-t border-gray-100 pt-4 flex justify-between items-center">
              <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Order Total:</span>
              <span className="text-lg font-black text-gray-900">₹{orderTotal.toLocaleString()}</span>
            </div>
          </div>

          {/* Right Panel: Verify & Edit Scanned details */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h3 className="text-sm font-bold text-gray-900">Verify Cheque Details</h3>
            <p className="text-xs text-gray-400 mt-1">Please review the details extracted by our AI. You can manually edit or correct any fields below.</p>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] text-gray-450 font-bold uppercase tracking-wider mb-1">Cheque Number</label>
                <input
                  type="text"
                  placeholder="e.g. 123456"
                  value={chequeNumber}
                  onChange={(e) => { setChequeNumber(e.target.value); setErrors(prev => ({ ...prev, chequeNumber: "" })) }}
                  className={`w-full border rounded-lg px-3 py-2.5 text-xs text-gray-855 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 transition ${errors.chequeNumber ? "border-red-400" : "border-gray-250"}`}
                />
                {errors.chequeNumber && <p className="mt-1 text-xs text-red-500">{errors.chequeNumber}</p>}
              </div>

              <div>
                <label className="block text-[10px] text-gray-450 font-bold uppercase tracking-wider mb-1">Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. HDFC Bank"
                  value={bankName}
                  onChange={(e) => { setBankName(e.target.value); setErrors(prev => ({ ...prev, bankName: "" })) }}
                  className={`w-full border rounded-lg px-3 py-2.5 text-xs text-gray-855 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 transition ${errors.bankName ? "border-red-400" : "border-gray-250"}`}
                />
                {errors.bankName && <p className="mt-1 text-xs text-red-500">{errors.bankName}</p>}
              </div>

              <div>
                <label className="block text-[10px] text-gray-450 font-bold uppercase tracking-wider mb-1">Cheque Date</label>
                <input
                  type="text"
                  placeholder="YYYY-MM-DD"
                  value={chequeDate}
                  onChange={(e) => setChequeDate(e.target.value)}
                  className="w-full border border-gray-250 rounded-lg px-3 py-2.5 text-xs text-gray-855 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[10px] text-gray-450 font-bold uppercase tracking-wider mb-1">Cheque Amount (₹)</label>
                <input
                  type="number"
                  placeholder="Cheque Amount"
                  value={chequeAmount}
                  onChange={(e) => setChequeAmount(e.target.value)}
                  className="w-full border border-gray-255 rounded-lg px-3 py-2.5 text-xs text-gray-855 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button onClick={() => handleStepChange(2)} className="flex items-center gap-2 px-5 py-3 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
            <MdArrowBack size={16} /> Back
          </button>
          <button
            onClick={() => { if (validateCheckout()) handlePlaceOrder("check") }}
            disabled={placing}
            className="flex-1 bg-gray-900 hover:bg-gray-700 text-white text-sm font-semibold py-3 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <MdShoppingCartCheckout size={18} /> {placing ? "Placing..." : `Place Order · ₹${orderTotal.toLocaleString()}`}
          </button>
        </div>
      </div>
    )
  }

  /* ── ONLINE MODE: Step 2 — Scan & Pay (QR Code) ── */
  if (step === 2 && paymentMode === "online") {
    return (
      <div className="max-w-3xl">
        <StepBar current={2} mode="online" onStepClick={handleStepChange} />

        <div className="bg-white rounded-2xl border border-gray-150 shadow-sm p-6 space-y-5 mt-4">
          {/* Header */}
          <div className="flex items-center gap-3 border-b border-gray-100 pb-3.5">
            <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
              <MdQrCode2 size={22} className="text-indigo-600" />
            </div>
            <div className="text-left">
              <h3 className="text-sm font-black text-gray-900">Scan & Pay</h3>
              <p className="text-[10px] text-gray-400 font-medium">Scan the QR code below using any UPI app</p>
            </div>
          </div>

          {/* Horizontal Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            {/* Left Column: QR Code, Amount & Screenshot */}
            <div className="bg-gradient-to-b from-indigo-50 to-white border border-indigo-100 rounded-2xl p-6 text-center space-y-4">
              {qrCodeUrl ? (
                <img
                  src={qrCodeUrl}
                  alt="Payment QR Code"
                  className="w-48 h-48 mx-auto rounded-xl object-contain shadow-inner"
                />
              ) : (
                <div className="w-48 h-48 mx-auto rounded-xl bg-gray-50 border-2 border-dashed border-gray-300 flex flex-col items-center justify-center gap-2">
                  <MdQrCode2 size={44} className="text-gray-300" />
                  <p className="text-xs text-gray-400 font-medium">QR Code</p>
                  <p className="text-[10px] text-gray-400">Contact admin for setup</p>
                </div>
              )}

              <div className="bg-white rounded-xl border border-gray-150 px-4 py-3 shadow-inner">
                <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Amount to Pay</p>
                <p className="text-2xl font-black text-indigo-700 mt-1">₹{orderTotal.toLocaleString()}</p>
              </div>

              {/* Upload Screenshot */}
              <div className="text-left">
                <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1.5">Upload Payment Screenshot</label>
                <label className={`flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-xl px-4 py-4 cursor-pointer transition ${chequeFile ? "border-green-400 bg-green-50" : "border-gray-200 hover:border-indigo-400 bg-gray-50"
                  }`}>
                  {chequeFile ? (
                    <>
                      <img
                        src={previewUrl}
                        alt="receipt preview"
                        className="w-full max-h-32 object-contain rounded-lg shadow-sm"
                      />
                      <p className="text-[10px] text-green-600 font-medium text-center truncate w-full">{chequeFile.name} · Change screenshot</p>
                    </>
                  ) : (
                    <>
                      <MdUploadFile size={20} className="text-indigo-500" />
                      <p className="text-xs font-semibold text-gray-600 text-center">Click to upload screenshot</p>
                      <p className="text-[9px] text-gray-400 text-center">JPG or PNG · Max 5MB</p>
                    </>
                  )}
                  <input
                    type="file" accept="image/*" className="hidden"
                    onChange={(e) => setChequeFile(e.target.files[0])}
                  />
                </label>
              </div>
            </div>

            {/* Right Column: Instructions, Contacts, Summary and Actions */}
            <div className="space-y-4">
              {/* Instructions */}
              <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-left space-y-2">
                <p className="text-xs font-bold text-indigo-900">How to pay:</p>
                <div className="space-y-1.5">
                  {[
                    "Open any UPI app (Google Pay, PhonePe, Paytm)",
                    "Scan the QR code shown left",
                    "Enter the exact amount and complete payment",
                    'Click "I\'ve Paid" below to place your order',
                  ].map((txt, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-indigo-800">
                      <span className="w-4.5 h-4.5 rounded-full bg-indigo-200 text-indigo-700 flex items-center justify-center shrink-0 text-[9px] font-bold mt-0.5">{i + 1}</span>
                      <span className="leading-snug">{txt}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Company Billing Contact Info */}
              <div className="bg-slate-50 border border-gray-150 rounded-xl p-3.5 text-left space-y-1.5 text-[11px] text-gray-600">
                <p className="font-extrabold text-[10px] uppercase tracking-wider text-gray-400">Need billing or payment help?</p>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                  <MdPhone size={13} className="text-indigo-500" />
                  <span>+91 98765 43210 / +91 87654 32109</span>
                </div>
                <div className="flex items-center gap-1.5 font-semibold text-gray-800">
                  <MdEmail size={13} className="text-indigo-500" />
                  <span>support@levincustomz.com</span>
                </div>
              </div>

              {/* Order summary */}
              <div className="bg-gray-50 rounded-xl px-4 py-3 text-left space-y-1.5">
                <p className="font-extrabold text-[10px] uppercase tracking-wider text-gray-400 mb-1">Items Summary</p>
                {cart.map((item) => (
                  <div key={`${item._id}-${item.size}`} className="flex justify-between text-xs text-gray-500">
                    <span className="truncate max-w-40">
                      {item.name} {item.size && <span>({item.size})</span>} × {item.qty}
                    </span>
                    <span className="font-medium text-gray-700 ml-2 shrink-0">₹{(item.distributorPrice * item.qty).toLocaleString()}</span>
                  </div>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => handleStepChange(1)} className="flex items-center gap-2 px-5 py-3 border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 transition">
                  <MdArrowBack size={16} /> Back
                </button>
                <button
                  onClick={() => handlePlaceOrder("online")}
                  disabled={placing}
                  className="flex-1 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-xs font-bold py-3 rounded-xl transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer shadow-md"
                >
                  <MdPayment size={16} /> {placing ? "Placing..." : "I've Paid — Place Order"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  /* ── CHECK MODE: Step 4 / ONLINE MODE: Step 3 — Order Placed ── */
  const isOrderPlacedStep = (paymentMode === "online" && step === 3) || (paymentMode === "check" && step === 4)
  if (isOrderPlacedStep) {
    return (
      <div className="max-w-3xl">
        <StepBar current={paymentMode === "online" ? 3 : 4} mode={paymentMode} onStepClick={handleStepChange} />

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-8 text-center space-y-4 max-w-lg mx-auto">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto ${paymentMode === "online" ? "bg-indigo-100" : "bg-orange-100"
            }`}>
            <MdAccessTime size={32} className={paymentMode === "online" ? "text-indigo-500" : "text-orange-500"} />
          </div>
          <h3 className="text-xl font-bold text-gray-900">Order Placed!</h3>
          <p className="text-sm text-gray-500">
            {paymentMode === "online"
              ? "Your order is pending admin verification of your online payment."
              : "Your order is pending admin verification of your cheque payment."}
          </p>

          {placedOrder && (
            <div className="bg-gray-50 rounded-xl p-4 text-left space-y-2 mt-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Order ID</span>
                <span className="font-semibold text-gray-900">#{placedOrder.id}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Payment</span>
                <span className="font-semibold text-gray-900">
                  {placedOrder.paymentMode === "online"
                    ? "Online (UPI/QR)"
                    : `${placedOrder.chequeNumber} · ${placedOrder.bankName}`}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Amount</span>
                <span className="font-bold text-gray-900">₹{placedOrder.totalAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Status</span>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${paymentMode === "online" ? "bg-indigo-100 text-indigo-700" : "bg-orange-100 text-orange-700"
                  }`}>
                  Pending Verification
                </span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 justify-center text-xs text-gray-400 pt-2">
            <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${paymentMode === "online" ? "bg-indigo-400" : "bg-orange-400"
              }`} />
            Redirecting to your orders...
          </div>
        </div>
      </div>
    )
  }
}
