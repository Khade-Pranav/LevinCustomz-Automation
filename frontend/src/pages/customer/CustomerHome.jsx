import { useEffect, useState, useMemo } from "react"
import { useNavigate, useLocation, Link } from "react-router-dom"
import api from "../../services/api"
import toast from "react-hot-toast"
import { useCustomerCartStore } from "../../store/customerCartStore"
import qrCodeImg from "../../assets/gp qr image.png"
import {
  MdSearch, MdClose, MdLogout, MdStorefront, MdPerson,
  MdFingerprint, MdEmail, MdPhone, MdCalendarToday,
  MdLock, MdShoppingCart, MdAdd, MdRemove, MdDelete,
  MdCheckCircle, MdAccessTime, MdCancel, MdReceipt,
  MdShoppingBag, MdLogin, MdPersonAdd, MdArrowForward,
  MdQrCode2, MdPayment, MdVisibility, MdVisibilityOff,
  MdInfo, MdLocationOn, MdHelpOutline, MdImage,
} from "react-icons/md"

const statusStyle = {
  Approved: { bg: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: MdCheckCircle, dot: "bg-emerald-500" },
  Pending: { bg: "bg-amber-100 text-amber-700 border-amber-200", icon: MdAccessTime, dot: "bg-amber-500 animate-pulse" },
  Rejected: { bg: "bg-red-100 text-red-600 border-red-200", icon: MdCancel, dot: "bg-red-500" },
}

const getPaymentBadge = (status, dueAmount) => {
  if (status === "Fully Paid") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-green-100 text-green-700 border border-green-200 whitespace-nowrap">
        Fully Paid ✓
      </span>
    );
  }
  if (status === "Partially Paid") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-200 whitespace-nowrap">
        Partially Paid (Due: ₹{dueAmount?.toLocaleString("en-IN")})
      </span>
    );
  }
  if (status === "Cancelled") {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-500 border border-gray-200 whitespace-nowrap">
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 border border-orange-200 whitespace-nowrap">
      Payment Approval Pending
    </span>
  );
};

export default function CustomerHome() {
  const navigate = useNavigate()
  const location = useLocation()

  // Safe fetch user details
  const user = useMemo(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "{}")
      return parsed || {}
    } catch {
      return {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])
  const token = localStorage.getItem("token")
  const isLoggedIn = !!((user?._id || user?.id) && token)

  // Compute active tab reactively based on URL path
  const activeTab = useMemo(() => {
    if (location.pathname === "/customer/cart") return "cart"
    if (location.pathname === "/customer/orders") return "orders"
    if (location.pathname === "/customer/profile") return "profile"
    if (location.pathname === "/customer/about") return "about"
    if (location.pathname === "/customer/contact") return "contact"
    return "catalog" // default for "/"
  }, [location.pathname])

  const setActiveTab = (tab) => {
    if (tab === "catalog") {
      navigate("/")
    } else {
      navigate(`/customer/${tab}`)
    }
  }

  // Handle pre-selected state redirects
  useEffect(() => {
    if (location.state?.tab) {
      const targetTab = location.state.tab
      navigate(targetTab === "catalog" ? "/" : `/customer/${targetTab}`, { replace: true, state: {} })
    }
  }, [location.state, navigate])

  // Redirect non-logged in users from profile tab
  useEffect(() => {
    if (activeTab === "profile" && !isLoggedIn) {
      navigate("/", { replace: true })
    }
  }, [activeTab, isLoggedIn, navigate])

  // Catalog State
  const [products, setProducts] = useState([])
  const [loadingCatalog, setLoadingCatalog] = useState(true)
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState("All")

  // Cart Store
  const {
    cart, updateQty, removeFromCart, clearCart,
    total, itemCount,
  } = useCustomerCartStore()

  // Orders State
  const [orders, setOrders] = useState([])
  const [loadingOrders, setLoadingOrders] = useState(false)
  const [orderFilterStatus, setOrderFilterStatus] = useState("All")
  const [orderFilterPayment, setOrderFilterPayment] = useState("All")
  const [placingOrder, setPlacingOrder] = useState(false)
  const [pendingOrder, setPendingOrder] = useState(null)
  const [showQrModal, setShowQrModal] = useState(false)
  const [selectedOrderForQr, setSelectedOrderForQr] = useState(null)
  const [detailsModal, setDetailsModal] = useState(null)
  const [paymentDetailModal, setPaymentDetailModal] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [submittingPayment, setSubmittingPayment] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [receiptFile, setReceiptFile] = useState(null)

  useEffect(() => {
    if (selectedOrderForQr) {
      setPaymentAmount(selectedOrderForQr.dueAmount || selectedOrderForQr.totalAmount || "")
    }
    setReceiptFile(null)
  }, [selectedOrderForQr, showQrModal])

  // Profile State
  const [profile, setProfile] = useState(null)
  const [passwords, setPasswords] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" })
  const [changing, setChanging] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // Contact Form State
  const [contactForm, setContactForm] = useState({ name: "", email: "", subject: "", message: "" })
  const [submittingQuery, setSubmittingQuery] = useState(false)

  const handleContactSubmit = (e) => {
    e.preventDefault()
    if (!contactForm.name || !contactForm.email || !contactForm.message) {
      return toast.error("Please fill in Name, Email, and Message")
    }
    setSubmittingQuery(true)
    setTimeout(() => {
      toast.success("Query submitted! Levin support will contact you shortly.", { icon: "📨" })
      setContactForm({ name: "", email: "", subject: "", message: "" })
      setSubmittingQuery(false)
    }, 1000)
  }

  // Redirect non-customers (admins & distributors) to their respective workspace dashboard
  useEffect(() => {
    if (isLoggedIn) {
      if (user.role === "admin") {
        navigate("/admin/dashboard", { replace: true })
      } else if (user.role === "distributor") {
        navigate("/distributor/home", { replace: true })
      }
    }
  }, [isLoggedIn, user, navigate])

  // 1. Fetch Catalog (Public Endpoint — no auth required)
  useEffect(() => {
    api.get("/customers/catalog")
      .then((res) => setProducts(res.data))
      .catch(() => toast.error("Failed to load catalog"))
      .finally(() => setLoadingCatalog(false))

    if (isLoggedIn && user.role === "customer") {
      useCustomerCartStore.getState().fetchCartFromServer()
    }
  }, [isLoggedIn, user.role])

  // 2a. Fetch pending order on mount to block new orders if one exists
  useEffect(() => {
    if (!isLoggedIn) return
    api.get("/customer-orders/mine")
      .then((res) => {
        const pending = res.data.find((o) => o.status === "Pending")
        setPendingOrder(pending || null)
      })
      .catch(() => { })
  }, [isLoggedIn])

  // 2. Fetch Orders when switching to Orders tab and user is authenticated
  useEffect(() => {
    if (activeTab !== "orders" || !isLoggedIn) return
    api.get("/customer-orders/mine")
      .then((res) => setOrders(res.data))
      .catch((err) => {
        if (err.response?.status !== 404) toast.error("Failed to load orders")
      })
      .finally(() => setLoadingOrders(false))
  }, [activeTab, isLoggedIn])

  // 3. Fetch Profile details
  useEffect(() => {
    if (activeTab !== "profile" || !isLoggedIn || profile) return
    api.get("/auth/me")
      .then((res) => setProfile(res.data))
      .catch(() => toast.error("Failed to load profile details"))
  }, [activeTab, profile, isLoggedIn])

  // Catalog category extraction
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

  const filteredOrders = useMemo(() => {
    let list = [...orders]
    if (orderFilterStatus !== "All") {
      list = list.filter((o) => o.status === orderFilterStatus)
    }
    if (orderFilterPayment !== "All") {
      list = list.filter((o) => o.paymentStatus === orderFilterPayment)
    }
    return list
  }, [orders, orderFilterStatus, orderFilterPayment])

  useEffect(() => {
    setCurrentPage(1)
  }, [orderFilterStatus, orderFilterPayment])

  const itemsPerPage = 10
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedOrders = useMemo(() => {
    return filteredOrders.slice(startIndex, startIndex + itemsPerPage)
  }, [filteredOrders, startIndex])

  // handleAddToCart unused

  // Trigger admin notification for online payment initiation
  const handleSelectOnlinePayment = async () => {
    setShowQrModal(true)
    try {
      const rawUser = localStorage.getItem("user")
      const user = rawUser ? JSON.parse(rawUser) : null
      const userName = user?.name || "Customer"
      await api.post("/notifications", {
        type: "info",
        title: "Instant Scan Clicked",
        message: `Customer "${userName}" clicked Pay Online / Instant Scan for ₹${orderTotal.toLocaleString()}.`,
        path: "/admin/customer-orders"
      })
    } catch (err) {
      console.error("Failed to send notification to admin:", err)
    }
  }

  const handleSelectOrderForQr = async (order) => {
    setSelectedOrderForQr(order)
    try {
      const rawUser = localStorage.getItem("user")
      const user = rawUser ? JSON.parse(rawUser) : null
      const userName = user?.name || "Customer"
      await api.post("/notifications", {
        type: "info",
        title: "Instant Scan Clicked",
        message: `Customer "${userName}" clicked Pay Online / Instant Scan for ₹${order.totalAmount?.toLocaleString()} (Order #${order._id.slice(-8).toUpperCase()}).`,
        path: "/admin/customer-orders"
      })
    } catch (err) {
      console.error("Failed to send notification to admin:", err)
    }
  }

  const handleCustomerNotifyOnlinePayment = async () => {
    const amt = Number(paymentAmount);
    if (!paymentAmount || isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid amount greater than zero");
      return;
    }
    if (amt > selectedOrderForQr.dueAmount) {
      toast.error(`Amount cannot exceed the remaining due of ₹${selectedOrderForQr.dueAmount.toLocaleString()}`);
      return;
    }

    setSubmittingPayment(true);
    try {
      const formData = new FormData();
      formData.append("amount", amt);
      if (receiptFile) {
        formData.append("chequeImage", receiptFile);
      }

      await api.post(`/customer-orders/${selectedOrderForQr._id}/notify-online`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      toast.success("Online payment notification sent to admin! Admin will verify and update your order soon.");
      setSelectedOrderForQr(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to notify admin of online payment");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Place Order handler
  const handlePlaceOrder = async () => {
    if (cart.length === 0) return toast.error("Your cart is empty")
    setPlacingOrder(true)
    try {
      const formData = new FormData()
      formData.append("products", JSON.stringify(cart))
      formData.append("paymentMode", "online")
      if (receiptFile) {
        formData.append("chequeImage", receiptFile)
      }

      await api.post("/customer-orders", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      })

      toast.success("Order placed successfully! 🎉")
      clearCart()
      setReceiptFile(null)
      setShowQrModal(false)
      // Refresh pending order state so cart tab blocks immediately
      const res = await api.get("/customer-orders/mine")
      setPendingOrder(res.data.find((o) => o.status === "Pending") || null)
      setActiveTab("orders")
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to place order")
    } finally {
      setPlacingOrder(false)
    }
  }

  // QR code URL — from env or placeholder
  const qrCodeUrl = import.meta.env.VITE_QR_CODE_URL || qrCodeImg

  // Change Password handler
  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (!passwords.currentPassword || !passwords.newPassword || !passwords.confirmPassword)
      return toast.error("All password fields are required")
    if (passwords.newPassword.length < 6)
      return toast.error("New password must be at least 6 characters")
    if (passwords.newPassword !== passwords.confirmPassword)
      return toast.error("Passwords do not match")
    setChanging(true)
    try {
      await api.put("/auth/change-password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      })
      toast.success("Password changed successfully!")
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" })
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to change password")
    } finally {
      setChanging(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("token")
    localStorage.removeItem("user")
    clearCart()
    toast.success("Logged out successfully")
    navigate("/")
    window.location.reload()
  }

  const cartCount = itemCount()
  const orderTotal = total()

  // Dynamic Navigation Tabs
  const tabs = [
    { key: "catalog", label: "Catalog", icon: MdStorefront },
    { key: "cart", label: "Cart", icon: MdShoppingCart, badge: cartCount },
    { key: "orders", label: "My Orders", icon: MdReceipt },
    isLoggedIn && { key: "profile", label: "My Profile", icon: MdPerson },
    { key: "about", label: "About Us", icon: MdInfo },
    { key: "contact", label: "Contact Us", icon: MdEmail },
  ].filter(Boolean)

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans">

      {/* ── Navbar ── */}
      <header className="bg-white border-b border-gray-100 shadow-sm sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">

          {/* Brand */}
          <div className="flex items-center gap-3">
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
                onClick={() => setActiveTab(key)}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 relative ${activeTab === key
                  ? "bg-white text-indigo-600 shadow-sm"
                  : "text-gray-500 hover:text-gray-950"
                  }`}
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

          {/* User Section / Auth State */}
          <div className="flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <div className="flex items-center gap-1.5 text-xs text-gray-700 bg-gray-50 border border-gray-100 px-2 py-1.5 sm:px-3.5 sm:py-2 rounded-xl font-bold max-w-30 sm:max-w-xs shrink-0">
                  <MdPerson size={15} className="text-indigo-500 shrink-0" />
                  <span className="truncate max-w-20 sm:max-w-37.5">{user.name}</span>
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
                <Link
                  to="/distributor/login"
                  className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-2 rounded-xl border border-indigo-200 transition"
                >
                  <MdStorefront size={15} /> Distributor Portal
                </Link>
                <Link
                  to="/login"
                  className="flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-gray-950 px-3.5 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 transition"
                >
                  <MdLogin size={15} /> Sign In
                </Link>
                <Link
                  to="/customer/register"
                  className="flex items-center gap-1.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 rounded-xl transition shadow-sm"
                >
                  <MdPersonAdd size={15} /> Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Hero Header for Guest Users */}
      {!isLoggedIn && activeTab === "catalog" && (
        <div className="bg-linear-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white py-12 px-6 relative overflow-hidden shrink-0">
          <div className="absolute -top-16 -right-16 w-64 h-64 bg-pink-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="max-w-4xl mx-auto text-center z-10 relative">
            <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 text-pink-300 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full mb-4 animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-pink-400" />
              Levin Premium LED Systems
            </span>
            <h1 className="text-3xl md:text-4xl font-extrabold mb-3 leading-tight">
              Premium Retail Storefront
            </h1>
            <p className="text-indigo-200 text-xs md:text-sm mb-6 max-w-md mx-auto leading-relaxed">
              Explore energy-efficient LED products at retail pricing. Guest cart enabled! Register to checkout and place orders.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link to="/customer/register" className="flex items-center gap-2 bg-white text-indigo-950 font-black text-xs px-5 py-2.5 rounded-xl hover:bg-indigo-50 transition shadow-md">
                <MdPersonAdd size={14} /> Create Free Account
              </Link>
              <Link to="/login" className="flex items-center gap-2 bg-white/10 border border-white/20 text-white font-bold text-xs px-5 py-2.5 rounded-xl hover:bg-white/20 transition">
                <MdLogin size={14} /> Sign In
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── Main Workspace Content ── */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">

        {/* ─────────────────────────────── TAB: CATALOG ─────────────────────── */}
        {activeTab === "catalog" && (
          <div>
            {isLoggedIn && (
              <div className="mb-6 bg-linear-to-r from-indigo-50 to-purple-50 p-6 rounded-2xl border border-indigo-100/50 shadow-sm flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-black text-indigo-900 leading-tight">Welcome, {user.name}! 👋</h1>
                  <p className="text-xs text-indigo-600 font-medium mt-1">Check out our retail catalogue and add products directly to your cart.</p>
                </div>
                <div className="hidden lg:flex shrink-0 w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold shadow-inner">
                  {user.name?.[0]}
                </div>
              </div>
            )}

            {/* Filter controls */}
            <div className="flex flex-wrap gap-3 mb-6 items-center">
              <div className="relative flex-1 min-w-60">
                <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search products by name or category…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition bg-white shadow-sm font-medium"
                />
                {search && (
                  <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <MdClose size={14} />
                  </button>
                )}
              </div>

              {/* Category selector */}
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${category === cat
                      ? "bg-indigo-600 text-white border-transparent shadow-sm"
                      : "bg-white border-gray-200 text-gray-600 hover:border-indigo-400"
                      }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-xs text-gray-400 font-bold tracking-wide uppercase mb-4">
              {filteredProducts.length} product{filteredProducts.length !== 1 ? "s" : ""} found
            </p>

            {/* Product Cards Grid */}
            {loadingCatalog ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
                {[...Array(8)].map((_, i) => (
                  <div key={i} className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse shadow-sm">
                    <div className="w-full h-36 bg-gray-100 rounded-xl mb-3" />
                    <div className="h-3.5 bg-gray-100 rounded w-3/4 mb-2" />
                    <div className="h-2.5 bg-gray-50 rounded w-1/2" />
                  </div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="w-16 h-16 rounded-full bg-gray-50 flex items-center justify-center mb-4 text-gray-300">
                  <MdStorefront size={28} />
                </div>
                <p className="text-sm font-bold text-gray-800">No products match your criteria</p>
                <button onClick={() => { setSearch(""); setCategory("All") }} className="mt-2 text-xs text-indigo-600 font-bold hover:underline">
                  Clear filters & search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
                {filteredProducts.map((p) => {
                  const isOutOfStock = p.stock <= 0
                  const isLowStock = p.stock > 0 && p.stock <= (p.lowStockLimit || 10)
                  return (
                    <div
                      key={p._id}
                      onClick={() => navigate(`/customer/product/${p._id}`)}
                      className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all flex flex-col overflow-hidden group cursor-pointer"
                    >
                      {/* Image */}
                      <div className="w-full h-40 bg-gray-50 flex items-center justify-center overflow-hidden relative">
                        {(p.images?.[0] || p.image) ? (
                          <img src={p.images?.[0] || p.image} alt={p.name} className="w-full h-full object-contain p-3 group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-gray-300">
                            <MdShoppingBag size={32} />
                            <span className="text-[10px] font-bold">No image</span>
                          </div>
                        )}
                        <span className={`absolute top-2.5 right-2.5 text-[9px] font-bold px-2 py-0.5 rounded-full shadow-sm border ${isOutOfStock ? "bg-rose-50 text-rose-600 border-rose-100" :
                          isLowStock ? "bg-amber-50 text-amber-700 border-amber-100 animate-pulse" :
                            "bg-emerald-50 text-emerald-700 border-emerald-100"
                          }`}>
                          {isOutOfStock ? "Out of stock" : isLowStock ? "Low stock" : "In stock"}
                        </span>
                      </div>

                      {/* Content details */}
                      <div className="p-4 flex flex-col flex-1 gap-1">
                        <span className="text-[9px] font-black text-indigo-600 uppercase tracking-widest">{p.category}</span>
                        <p className="text-xs md:text-sm font-bold text-gray-900 group-hover:text-indigo-600 transition-colors leading-snug line-clamp-2">
                          {p.name}
                        </p>
                        {p.description && (
                          <p className="text-[11px] text-gray-400 line-clamp-2 mt-0.5 leading-relaxed">{p.description}</p>
                        )}

                        {/* Pricing */}
                        <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between">
                          <div>
                            <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">MRP Price</p>
                            <p className="text-base font-black text-gray-900">₹{p.price?.toLocaleString()}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ─────────────────────────────── TAB: CART ────────────────────────── */}
        {activeTab === "cart" && (
          <div className="max-w-3xl mx-auto">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-black text-gray-900">Retail Cart</h1>
                <p className="text-xs text-gray-500 mt-1">Manage and checkout products in your local session</p>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-xs text-rose-500 hover:text-rose-700 font-bold transition flex items-center gap-1 px-3 py-1.5 rounded-lg hover:bg-rose-50"
                >
                  <MdDelete size={14} /> Empty Cart
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
                <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center mb-4 text-indigo-400 shadow-inner">
                  <MdShoppingCart size={28} />
                </div>
                <h3 className="text-sm font-bold text-gray-800 mb-1">Your cart is currently empty</h3>
                <p className="text-xs text-gray-400 mb-5 max-w-xs leading-relaxed">Browse the premium LED product catalog to add items to your cart.</p>
                <button
                  onClick={() => setActiveTab("catalog")}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition shadow-sm"
                >
                  Explore Catalog
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Cart list card */}
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                  <div className="divide-y divide-gray-100">
                    {cart.map((item) => (
                      <div key={`${item._id}-${item.size}`} className="flex items-center gap-3 p-4 hover:bg-gray-50/50 transition">
                        {/* Img */}
                        <div className="w-12 h-12 rounded-xl bg-gray-50 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {(item.images?.[0] || item.image) ? (
                            <img src={item.images?.[0] || item.image} alt={item.name} className="w-full h-full object-contain p-1" />
                          ) : (
                            <MdShoppingBag size={18} className="text-gray-300" />
                          )}
                        </div>

                        {/* Title and price info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs md:text-sm font-black text-gray-900 truncate">
                            {item.name} {item.size && <span className="text-indigo-600 font-bold">({item.size})</span>}
                          </p>
                          <p className="text-[10px] text-indigo-500 font-bold uppercase tracking-wider mt-0.5">{item.category}</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">₹{item.customerPrice?.toLocaleString()} each</p>
                        </div>

                        {/* Quantity Controls */}
                        <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden shrink-0 bg-white">
                          <button
                            onClick={() => updateQty(item._id, item.size, item.qty - 1)}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:bg-gray-100 font-bold transition"
                          >
                            <MdRemove size={14} />
                          </button>
                          <span className="w-8 h-7 flex items-center justify-center text-xs font-black text-gray-900 border-x border-gray-200 bg-gray-50/55">
                            {item.qty}
                          </span>
                          <button
                            onClick={() => {
                              if (item.qty >= (item.stock || 0)) {
                                return toast.error(`Cannot exceed available stock of ${item.stock || 0} units`)
                              }
                              updateQty(item._id, item.size, item.qty + 1)
                            }}
                            className="w-7 h-7 flex items-center justify-center text-gray-500 hover:bg-gray-100 font-bold transition"
                          >
                            <MdAdd size={14} />
                          </button>
                        </div>

                        {/* Subtotal */}
                        <div className="w-20 text-right shrink-0">
                          <p className="text-xs md:text-sm font-black text-gray-900">
                            ₹{(item.customerPrice * item.qty).toLocaleString()}
                          </p>
                        </div>

                        <button
                          onClick={() => removeFromCart(item._id, item.size)}
                          className="text-gray-300 hover:text-rose-600 transition shrink-0 p-1 rounded-lg hover:bg-rose-50"
                        >
                          <MdDelete size={16} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Summary Bar */}
                  <div className="bg-gradient-to-r from-indigo-50/50 to-purple-50/50 p-4 border-t border-gray-100 flex items-center justify-between">
                    <div>
                      <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Total Quantity</p>
                      <p className="text-xs text-gray-600 font-bold">{cartCount} unit{cartCount !== 1 ? "s" : ""}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-gray-400 font-black uppercase tracking-wider">Order Value</p>
                      <p className="text-xl font-black text-indigo-700">₹{orderTotal.toLocaleString()}</p>
                    </div>
                  </div>
                </div>

                {/* Checkout order placement button */}
                {isLoggedIn && pendingOrder ? (
                  <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-6 text-center space-y-4">
                    <div className="w-14 h-14 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                      <MdAccessTime size={28} className="text-amber-500" />
                    </div>
                    <h3 className="text-sm font-bold text-gray-900">Order Pending Verification</h3>
                    <p className="text-xs text-gray-500">
                      You have an order awaiting admin approval.<br />
                      You cannot place a new order until it is approved.
                    </p>
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 text-left space-y-2">
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Order ID</span>
                        <span className="font-bold text-gray-900">#{pendingOrder._id.slice(-8).toUpperCase()}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Amount</span>
                        <span className="font-bold text-gray-900">₹{pendingOrder.totalAmount?.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Status</span>
                        <span className="flex items-center gap-1.5 font-bold text-amber-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse inline-block" />
                          Pending Verification
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setActiveTab("orders")}
                      className="w-full flex items-center justify-center gap-1.5 border border-gray-200 text-gray-700 text-xs font-bold py-2.5 rounded-xl hover:bg-gray-50 transition"
                    >
                      <MdArrowForward size={14} /> View My Orders
                    </button>
                  </div>
                ) : isLoggedIn ? (
                  <button
                    onClick={handleSelectOnlinePayment}
                    disabled={placingOrder}
                    className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs md:text-sm rounded-2xl transition shadow-md hover:shadow-lg flex items-center justify-center gap-2 disabled:opacity-65"
                  >
                    <MdQrCode2 size={16} /> Pay Online · ₹{orderTotal.toLocaleString()}
                  </button>
                ) : (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col gap-3 shadow-inner">
                    <p className="text-xs text-amber-800 font-bold leading-relaxed text-center">
                      🔒 Your order details are secure! Please sign in to verify your retail customer account and place the order.
                    </p>
                    <button
                      onClick={() => {
                        toast.error("Please sign in to place your order.")
                        navigate("/login", { state: { fromCart: true } })
                      }}
                      className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-black text-xs md:text-sm rounded-xl transition shadow-md flex items-center justify-center gap-2"
                    >
                      <MdLogin size={16} /> Sign In to Place Order · ₹{orderTotal.toLocaleString()}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ─────────────────────────────── TAB: MY ORDERS ─────────────────────── */}
        {activeTab === "orders" && (
          <div className="max-w-3xl mx-auto">
            {!isLoggedIn ? (
              <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
                <div className="w-16 h-16 rounded-full bg-amber-50 flex items-center justify-center mb-4 text-amber-500 shadow-inner">
                  <MdReceipt size={28} />
                </div>
                <h3 className="text-sm font-bold text-gray-800 mb-1">Track Your Orders</h3>
                <p className="text-xs text-gray-400 mb-5 max-w-xs leading-relaxed">Sign in to your registered customer account to track order approvals and view bills.</p>
                <button
                  onClick={() => navigate("/login")}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition shadow-sm"
                >
                  Sign In Now
                </button>
              </div>
            ) : (
              <>
                <div className="mb-6">
                  <h1 className="text-2xl font-black text-gray-900 font-sans">Your Orders</h1>
                  <p className="text-xs text-gray-500 mt-1">Track verification statuses and download order invoices</p>
                </div>

                <div className="mb-6 flex flex-wrap gap-4 items-end justify-between bg-white border border-gray-100 rounded-2xl p-4 shadow-sm">
                  <div className="flex flex-wrap gap-4 items-center text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Order Status</label>
                      <select
                        value={orderFilterStatus}
                        onChange={(e) => setOrderFilterStatus(e.target.value)}
                        className="border border-gray-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-600 bg-white font-bold text-gray-700 text-xs transition cursor-pointer"
                      >
                        <option value="All">All Statuses</option>
                        <option value="Pending">Pending Approval</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Payment Status</label>
                      <select
                        value={orderFilterPayment}
                        onChange={(e) => setOrderFilterPayment(e.target.value)}
                        className="border border-gray-200 rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-600 bg-white font-bold text-gray-700 text-xs transition cursor-pointer"
                      >
                        <option value="All">All Payments</option>
                        <option value="Pending Payment">Pending Payment</option>
                        <option value="Partially Paid">Partially Paid</option>
                        <option value="Fully Paid">Fully Paid</option>
                      </select>
                    </div>
                  </div>
                  {(orderFilterStatus !== "All" || orderFilterPayment !== "All") && (
                    <button
                      onClick={() => {
                        setOrderFilterStatus("All")
                        setOrderFilterPayment("All")
                      }}
                      className="text-xs text-indigo-600 hover:text-indigo-800 underline font-bold transition cursor-pointer pb-1"
                    >
                      Clear Filters
                    </button>
                  )}
                </div>

                {loadingOrders ? (
                  <div className="space-y-4">
                    {[...Array(3)].map((_, i) => (
                      <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse shadow-sm">
                        <div className="h-4 bg-gray-100 rounded w-28 mb-3" />
                        <div className="h-3 bg-gray-50 rounded w-full" />
                      </div>
                    ))}
                  </div>
                ) : orders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
                    <div className="w-16 h-16 rounded-full bg-indigo-50/50 flex items-center justify-center mb-4 text-indigo-400 shadow-inner">
                      <MdReceipt size={28} />
                    </div>
                    <h3 className="text-sm font-bold text-gray-800 mb-1">No orders placed yet</h3>
                    <p className="text-xs text-gray-400 mb-5 leading-relaxed">Browse products in our LED catalog and place your first order.</p>
                    <button
                      onClick={() => setActiveTab("catalog")}
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition shadow-sm"
                    >
                      Browse Catalog
                    </button>
                  </div>
                ) : filteredOrders.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
                    <div className="w-16 h-16 rounded-full bg-indigo-50/50 flex items-center justify-center mb-4 text-indigo-400 shadow-inner">
                      <MdReceipt size={28} />
                    </div>
                    <h3 className="text-sm font-bold text-gray-800 mb-1">No orders match your filters</h3>
                    <p className="text-xs text-gray-400 mb-5 leading-relaxed">Try adjusting or clearing your active status and payment filters.</p>
                    <button
                      onClick={() => {
                        setOrderFilterStatus("All")
                        setOrderFilterPayment("All")
                      }}
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition shadow-sm cursor-pointer"
                    >
                      Clear Filters
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {paginatedOrders.map((order) => {
                      const sty = statusStyle[order.status] || statusStyle.Pending
                      return (
                        <div key={order._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-md transition-all duration-300">
                          {/* Order Header */}
                          <div className="flex items-start justify-between mb-4 flex-wrap gap-2">
                            <div>
                              <p className="text-xs md:text-sm font-black text-gray-900 uppercase">
                                Order #{order._id.slice(-8).toUpperCase()}
                              </p>
                              <p className="text-[11px] text-gray-400 font-semibold mt-0.5">
                                {new Date(order.createdAt).toLocaleDateString("en-IN", {
                                  day: "numeric", month: "long", year: "numeric"
                                })}
                              </p>
                            </div>
                            <span className={`flex items-center gap-1 text-[10px] font-bold px-3 py-1 rounded-full border ${sty.bg}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${sty.dot}`} />
                              {order.status}
                            </span>
                          </div>

                          {/* Ordered Products */}
                          <div className="flex flex-wrap gap-2 mb-4">
                            {order.products?.map((item, i) => (
                              <div key={i} className="flex items-center gap-2 bg-gray-50 border border-gray-100 rounded-xl px-3 py-1.5 shrink-0">
                                {(item.images?.[0] || item.image) && (
                                  <img src={item.images?.[0] || item.image} alt={item.name} className="w-6 h-6 object-contain rounded" />
                                )}
                                <div>
                                  <p className="text-[11px] font-bold text-gray-800 max-w-40 truncate">
                                    {item.name} {item.size && <span className="text-indigo-600 font-bold">({item.size})</span>}
                                  </p>
                                  <p className="text-[9px] text-gray-400 font-bold">Qty: {item.qty} × ₹{item.customerPrice?.toLocaleString()}</p>
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Order Footer */}
                          <div className="flex items-center justify-between pt-3 border-t border-gray-50 flex-wrap gap-2.5">
                            <div className="flex items-center gap-4 flex-wrap">
                              <div>
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Total amount</span>
                                <p className="text-base font-black text-indigo-700">₹{order.totalAmount?.toLocaleString()}</p>
                              </div>
                              {getPaymentBadge(order.paymentStatus, order.dueAmount)}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setDetailsModal(order)}
                                className="flex items-center justify-center bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-3.5 py-2 rounded-xl transition cursor-pointer"
                              >
                                View Details
                              </button>
                              {(order.paymentStatus === "Pending Payment" || order.paymentStatus === "Partially Paid") && (
                                <button
                                  onClick={() => handleSelectOrderForQr(order)}
                                  className="flex items-center gap-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-3.5 py-2 rounded-xl border border-indigo-100 transition shadow-xs cursor-pointer"
                                >
                                  <MdQrCode2 size={15} />
                                  <span>Pay Now</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}

                    {/* Pagination Controls */}
                    {totalPages > 1 && (
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-gray-100 mt-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            disabled={currentPage === 1}
                            onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                            className="w-7 h-7 rounded-lg border border-gray-200 text-gray-400 hover:text-indigo-650 hover:bg-gray-50 flex items-center justify-center transition disabled:opacity-50 disabled:hover:bg-transparent cursor-pointer font-bold"
                          >
                            ‹
                          </button>
                          {Array.from({ length: totalPages }, (_, i) => i + 1)
                            .filter((page) => page >= currentPage - 2 && page <= currentPage + 2)
                            .map((page) => (
                              <button
                                key={page}
                                onClick={() => setCurrentPage(page)}
                                className={`w-7 h-7 rounded-lg text-xs font-black transition ${currentPage === page
                                  ? "bg-indigo-600 text-white shadow-xs"
                                  : "border border-gray-200 text-gray-500 hover:bg-gray-50 cursor-pointer"
                                  }`}
                              >
                                {page}
                              </button>
                            ))}
                          <button
                            disabled={currentPage === totalPages}
                            onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                            className="w-7 h-7 rounded-lg border border-gray-200 text-gray-400 hover:text-indigo-650 hover:bg-gray-50 flex items-center justify-center transition disabled:opacity-50 disabled:hover:bg-transparent cursor-pointer font-bold"
                          >
                            ›
                          </button>
                        </div>
                        <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">
                          Showing {startIndex + 1}–{Math.min(startIndex + itemsPerPage, filteredOrders.length)} of {filteredOrders.length} orders
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ─────────────────────────────── TAB: PROFILE ─────────────────────── */}
        {activeTab === "profile" && (
          <div>
            {!isLoggedIn ? (
              <div className="max-w-md mx-auto flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
                <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center mb-4 text-indigo-500 shadow-inner">
                  <MdPerson size={28} />
                </div>
                <h3 className="text-sm font-bold text-gray-800 mb-1">Manage Your Profile</h3>
                <p className="text-xs text-gray-400 mb-5 max-w-xs leading-relaxed">View your verified retail profile credentials and configure accounts security.</p>
                <div className="flex gap-2">
                  <button onClick={() => navigate("/login")} className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black rounded-xl transition shadow-sm">Sign In</button>
                  <button onClick={() => navigate("/customer/register")} className="px-5 py-2 border border-gray-200 text-gray-600 hover:bg-gray-50 text-xs font-black rounded-xl transition">Register</button>
                </div>
              </div>
            ) : (
              <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-start">

                {/* ID Card Display */}
                <div className="flex flex-col items-center">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Official Verification Badge</h3>

                  {/* Premium ID Card styling */}
                  <div className="relative w-full max-w-sm h-60 rounded-[28px] overflow-hidden shadow-xl p-5 flex flex-col justify-between text-white border border-white/20 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 shrink-0">
                    <div className="absolute -top-12 -right-12 w-40 h-40 bg-pink-500/15 rounded-full blur-2xl pointer-events-none" />
                    <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

                    <div className="flex justify-between items-start z-10">
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-pink-400 animate-pulse" />
                          <span className="text-[10px] font-black tracking-widest uppercase text-pink-300">Levin Customz</span>
                        </div>
                        <p className="text-[8px] text-gray-400 uppercase tracking-wider font-bold mt-0.5">Verified Retail customer</p>
                      </div>
                      <span className="text-[9px] font-black bg-white/10 text-white px-2.5 py-0.5 rounded-full border border-white/20 uppercase tracking-widest">
                        Customer
                      </span>
                    </div>

                    <div className="flex gap-3.5 items-center my-auto z-10">
                      <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-pink-500 to-indigo-500 p-0.5 shadow-lg shrink-0">
                        <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center font-black text-lg text-white">
                          {profile?.name?.[0] || user.name?.[0]}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-base font-extrabold truncate text-white leading-tight">{profile?.name || user.name}</h4>
                        <p className="text-[9px] text-pink-300 font-bold uppercase tracking-wider mt-1 flex items-center gap-0.5">
                          <MdFingerprint size={12} className="text-pink-400" /> CST-{(profile?._id || user?._id || user?.id || "")?.slice(-8).toUpperCase()}
                        </p>
                        <div className="flex flex-col gap-0.5 mt-2">
                          <p className="text-[10px] text-gray-300 flex items-center gap-1 truncate">
                            <MdEmail size={10} className="text-gray-400 shrink-0" /> {profile?.email || user.email}
                          </p>
                          {(profile?.contact || user.contact) && (
                            <p className="text-[10px] text-gray-300 flex items-center gap-1">
                              <MdPhone size={10} className="text-gray-400 shrink-0" /> {profile?.contact || user.contact}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center border-t border-white/10 pt-2.5 mt-0.5 z-10">
                      <div className="flex items-center gap-1 text-[9px] text-gray-400">
                        <MdCalendarToday size={10} />
                        <span>Joined {profile ? new Date(profile.createdAt).toLocaleDateString() : ""}</span>
                      </div>
                      <div className="flex items-center gap-1 bg-emerald-500/10 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        <span className="w-1 h-1 rounded-full bg-emerald-400 animate-ping" />
                        <span className="text-[8px] font-bold uppercase tracking-wider">Active</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Password Manager Card */}
                <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
                  <div className="flex items-center gap-2 mb-5">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 shadow-inner">
                      <MdLock size={16} />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-gray-900">Change Password</h3>
                      <p className="text-[11px] text-gray-400 font-medium">Update account security credentials</p>
                    </div>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Current Password</label>
                      <div className="relative">
                        <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                          type={showCurrentPassword ? "text" : "password"}
                          placeholder="••••••••"
                          value={passwords.currentPassword}
                          onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                          className="w-full pl-9 pr-10 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                        />
                        {passwords.currentPassword && (
                          <button
                            type="button"
                            onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                          >
                            {showCurrentPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">New Password</label>
                      <div className="relative">
                        <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                          type={showNewPassword ? "text" : "password"}
                          placeholder="At least 6 characters"
                          value={passwords.newPassword}
                          onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                          className="w-full pl-9 pr-10 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                        />
                        {passwords.newPassword && (
                          <button
                            type="button"
                            onClick={() => setShowNewPassword(!showNewPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                          >
                            {showNewPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
                          </button>
                        )}
                      </div>
                      {passwords.newPassword && passwords.newPassword.length < 6 && (
                        <p className="mt-1 text-[10px] text-red-500 font-semibold">New password must be at least 6 characters</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Confirm Password</label>
                      <div className="relative">
                        <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
                        <input
                          type={showConfirmPassword ? "text" : "password"}
                          placeholder="Re-enter new password"
                          value={passwords.confirmPassword}
                          onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                          className="w-full pl-9 pr-10 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                        />
                        {passwords.confirmPassword && (
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                          >
                            {showConfirmPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
                          </button>
                        )}
                      </div>
                      {passwords.confirmPassword && passwords.newPassword && (
                        passwords.newPassword !== passwords.confirmPassword ? (
                          <p className="mt-1 text-[10px] text-red-500 font-semibold">Passwords do not match</p>
                        ) : passwords.newPassword.length >= 6 ? (
                          <p className="mt-1 text-[10px] text-green-600 font-semibold">Passwords match</p>
                        ) : null
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={changing}
                      className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition shadow-sm disabled:opacity-50 mt-1"
                    >
                      {changing ? "Updating password…" : "Save New Password"}
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─────────────────────────────── TAB: ABOUT US ─────────────────────── */}
        {activeTab === "about" && (
          <div className="max-w-4xl mx-auto space-y-8 animate-fadeIn">
            {/* Hero banner */}
            <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 text-white rounded-[32px] p-8 md:p-10 shadow-xl relative overflow-hidden text-center shrink-0">
              <div className="absolute -top-16 -right-16 w-64 h-64 bg-pink-500/15 rounded-full blur-3xl pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />
              <div className="max-w-2xl mx-auto space-y-3 relative z-10">
                <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 text-pink-300 text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full">
                  Who We Are
                </span>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Illuminating Innovation</h1>
                <p className="text-indigo-200 text-xs md:text-sm leading-relaxed">
                  Levin Customz designs premium, bespoke, high-performance automotive and custom ambient LED lighting systems.
                </p>
              </div>
            </div>

            {/* Content grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3 shadow-sm hover:shadow-md transition">
                <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shadow-inner">
                  <MdStorefront size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-900">Premium Materials</h3>
                <p className="text-xs text-gray-400 font-medium leading-relaxed">
                  We use advanced automotive-grade LEDs, state-of-the-art aluminum casings, and smart heat-sink technology to construct systems built to last.
                </p>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3 shadow-sm hover:shadow-md transition">
                <div className="w-10 h-10 rounded-lg bg-pink-50 text-pink-600 flex items-center justify-center shadow-inner">
                  <MdHelpOutline size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-900">2-Year Replacement Warranty</h3>
                <p className="text-xs text-gray-400 font-medium leading-relaxed">
                  Every custom assembly is verified under rigorous load parameters. We provide a full 2-year warranty for absolute peace of mind.
                </p>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3 shadow-sm hover:shadow-md transition">
                <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shadow-inner">
                  <MdShoppingCart size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-900">Custom Styling Options</h3>
                <p className="text-xs text-gray-400 font-medium leading-relaxed">
                  Tailored designs to fit special dimensions, vehicle models, or custom spaces. Explore size configurations right in our catalog.
                </p>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 p-6 space-y-3 shadow-sm hover:shadow-md transition">
                <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-inner">
                  <MdCheckCircle size={20} />
                </div>
                <h3 className="text-sm font-bold text-gray-900">Express Safe Shipping</h3>
                <p className="text-xs text-gray-400 font-medium leading-relaxed">
                  Safe packaging and double-box shipping with comprehensive tracking alerts so your products arrive in pristine condition.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ─────────────────────────────── TAB: CONTACT US ───────────────────── */}
        {activeTab === "contact" && (
          <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn">
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">

              {/* Info Column */}
              <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 p-6 space-y-6 shadow-sm">
                <div>
                  <h2 className="text-lg font-black text-gray-900">Get in Touch</h2>
                  <p className="text-xs text-gray-400 mt-1 font-medium">Have questions or want customized lights?</p>
                </div>

                <div className="space-y-4">
                  <div className="flex gap-3 items-start">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                      <MdLocationOn size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">Our HQ Location</p>
                      <p className="text-[11px] text-gray-400 font-medium mt-1 leading-relaxed">
                        123 LED Light Street, Industrial Area,<br />
                        Phase 2, New Delhi, Delhi - 110020, India
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 items-start border-t border-gray-50 pt-4">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                      <MdPhone size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">Direct Helplines</p>
                      <p className="text-[11px] text-gray-400 font-medium mt-1">
                        +91 98765 43210<br />
                        +91 87654 32109
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 items-start border-t border-gray-50 pt-4">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                      <MdEmail size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">Support Mailbox</p>
                      <p className="text-[11px] text-indigo-600 font-bold mt-1 hover:underline cursor-pointer">
                        support@levincustomz.com
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-3 items-start border-t border-gray-50 pt-4">
                    <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                      <MdAccessTime size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-gray-800">Business Hours</p>
                      <p className="text-[11px] text-gray-400 font-medium mt-1 leading-relaxed">
                        Monday to Saturday: 9:00 AM - 6:00 PM<br />
                        <span className="text-red-500 font-bold text-[10px]">Closed on Sundays</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Form Column */}
              <div className="lg:col-span-3 bg-white rounded-3xl border border-gray-100 p-6 shadow-sm">
                <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <MdEmail size={18} className="text-indigo-600" /> Send a Message
                </h3>

                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Your Name</label>
                      <input
                        type="text"
                        placeholder="John Doe"
                        value={contactForm.name}
                        onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Your Email</label>
                      <input
                        type="email"
                        placeholder="john@example.com"
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Subject</label>
                    <input
                      type="text"
                      placeholder="e.g. Custom size availability query"
                      value={contactForm.subject}
                      onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">Message</label>
                    <textarea
                      rows="4"
                      placeholder="Describe your lighting project or custom support query..."
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingQuery}
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition shadow-sm disabled:opacity-50 mt-1"
                  >
                    {submittingQuery ? "Submitting..." : "Send Message"}
                  </button>
                </form>
              </div>

            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-100 bg-white pt-10 pb-6 px-6 shrink-0 shadow-inner animate-fadeIn">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand Column */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shrink-0 shadow-md">
                <MdStorefront size={16} />
              </div>
              <span className="text-sm font-black text-gray-900">Levin Customz</span>
            </div>
            <p className="text-xs text-gray-400 font-medium leading-relaxed">
              Engineering premium, high-performance custom LED systems and bespoke lighting setups for automotive and styling needs.
            </p>
          </div>
          {/* Quick Links Column */}
          <div>
            <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Quick Navigation</h4>
            <ul className="space-y-2 text-xs font-semibold text-gray-500">
              <li><button onClick={() => setActiveTab("catalog")} className="hover:text-indigo-600 transition">Browse Catalog</button></li>
              <li><button onClick={() => setActiveTab("about")} className="hover:text-indigo-600 transition">About Us</button></li>
              <li><button onClick={() => setActiveTab("contact")} className="hover:text-indigo-600 transition">Contact Us</button></li>
              <li><button onClick={() => setActiveTab("orders")} className="hover:text-indigo-600 transition">Track Orders</button></li>
            </ul>
          </div>
          {/* Contact Details Column */}
          <div>
            <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Get in Touch</h4>
            <ul className="space-y-2 text-xs font-semibold text-gray-500">
              <li className="flex items-center gap-1.5"><MdPhone size={14} className="text-indigo-500" /> +91 98765 43210</li>
              <li className="flex items-center gap-1.5"><MdEmail size={14} className="text-indigo-500" /> support@levincustomz.com</li>
              <li className="flex items-start gap-1.5"><MdLocationOn size={14} className="text-indigo-500 mt-0.5 shrink-0" /> <span className="leading-snug">New Delhi, India</span></li>
            </ul>
          </div>
          {/* Warranty / Policy Column */}
          <div>
            <h4 className="text-[11px] font-black text-gray-400 uppercase tracking-wider mb-3">Product Promise</h4>
            <p className="text-xs text-gray-400 font-medium leading-relaxed">
              We stand by our quality. All premium custom builds carry a 2-Year Replacement Warranty. Fast shipping and secured transit across India.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto pt-6 border-t border-gray-50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[11px] text-gray-400 font-bold">
            © {new Date().getFullYear()} <span className="text-gray-600 font-extrabold">Levin Customz</span>. All rights reserved.
          </p>
          <span className="text-[9px] font-black uppercase tracking-wider text-gray-300">verified storefront</span>
        </div>
      </footer>
      {/* QR Code Payment Modal */}
      {(showQrModal || selectedOrderForQr) && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => {
            setShowQrModal(false)
            setSelectedOrderForQr(null)
            setReceiptFile(null)
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 space-y-5 animate-fadeIn"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-50 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                  <MdQrCode2 size={22} className="text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-900">
                    {selectedOrderForQr ? "Pay for Order" : "Scan & Pay"}
                  </h3>
                  <p className="text-[10px] text-gray-400 font-medium">Scan with any UPI app</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowQrModal(false)
                  setSelectedOrderForQr(null)
                  setReceiptFile(null)
                }}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-400 hover:text-gray-600"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Horizontal Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">

              {/* Left Column: QR Code & Amount */}
              <div className="bg-gradient-to-b from-indigo-50 to-white border border-indigo-100 rounded-2xl p-6 text-center">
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

                {selectedOrderForQr ? (
                  <>
                    <div className="mt-4 bg-white rounded-xl border border-gray-150 p-4 shadow-inner text-left space-y-3">
                      <div>
                        <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">Outstanding Due</span>
                        <p className="text-xl font-black text-indigo-700 mt-0.5">₹{selectedOrderForQr.dueAmount?.toLocaleString()}</p>
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Amount paying (₹)</label>
                        <input
                          type="number"
                          value={paymentAmount}
                          onChange={(e) => setPaymentAmount(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs font-semibold bg-white"
                          placeholder="Enter amount to pay"
                        />
                      </div>
                    </div>

                    <label className="block cursor-pointer mt-3">
                      {receiptFile ? (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase mb-1 text-left">Receipt Preview (Click to change)</p>
                          <img
                            src={URL.createObjectURL(receiptFile)}
                            alt="Receipt Preview"
                            className="w-full h-32 object-cover rounded-xl shadow-md border border-gray-200 hover:opacity-90 transition"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:bg-gray-100/50 hover:border-gray-300 transition">
                          <MdImage size={24} className="text-indigo-500" />
                          <span className="text-[10px] font-bold">Upload Payment Receipt / Screenshot</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setReceiptFile(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <div className="mt-4 bg-white rounded-xl border border-gray-150 px-4 py-3 shadow-inner">
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Amount to Pay</p>
                      <p className="text-2xl font-black text-indigo-700 mt-1">
                        ₹{orderTotal.toLocaleString()}
                      </p>
                    </div>

                    <label className="block cursor-pointer mt-3">
                      {receiptFile ? (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase mb-1 text-left">Receipt Preview (Click to change)</p>
                          <img
                            src={URL.createObjectURL(receiptFile)}
                            alt="Receipt Preview"
                            className="w-full h-32 object-contain rounded-xl shadow-md border border-gray-200 hover:opacity-90 transition animate-fadeIn"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:bg-gray-100/50 hover:border-gray-300 transition">
                          <MdImage size={24} className="text-indigo-500" />
                          <span className="text-[10px] font-bold">Upload Payment Receipt / Screenshot</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setReceiptFile(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
                  </>
                )}
              </div>

              {/* Right Column: Instructions, Contacts, and Actions */}
              <div className="space-y-4">
                {/* Instructions */}
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-left space-y-2">
                  <p className="text-xs font-bold text-indigo-900">How to pay:</p>
                  <div className="space-y-1.5">
                    {[
                      "Open any UPI app (Google Pay, PhonePe, Paytm)",
                      "Scan the QR code shown left",
                      "Enter the exact amount and complete payment",
                      'Click "I\'ve Paid" below to confirm your order',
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

                {/* Action buttons */}
                {selectedOrderForQr ? (
                  <button
                    onClick={handleCustomerNotifyOnlinePayment}
                    disabled={submittingPayment}
                    className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs rounded-xl transition shadow-md flex items-center justify-center cursor-pointer disabled:opacity-50"
                  >
                    {submittingPayment ? "Submitting..." : "I've Paid"}
                  </button>
                ) : (
                  <div className="flex gap-3">
                    <button
                      onClick={() => {
                        setShowQrModal(false)
                        setReceiptFile(null)
                      }}
                      className="flex-1 py-3 border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handlePlaceOrder}
                      disabled={placingOrder}
                      className="flex-1 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs rounded-xl transition shadow-md flex items-center justify-center gap-2 disabled:opacity-65"
                    >
                      {placingOrder ? (
                        <><span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Placing...</>
                      ) : (
                        <><MdPayment size={14} /> I've Paid — Place Order</>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Customer View Order Details Modal */}
      {detailsModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setDetailsModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-5 overflow-y-auto max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">Order Details</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  ID: #{detailsModal._id.slice(-8).toUpperCase()} · {new Date(detailsModal.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "numeric" })}
                </p>
              </div>
              <button
                onClick={() => setDetailsModal(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-400 hover:text-gray-600"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Products */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Items Ordered</p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                {detailsModal.products?.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs bg-gray-50 border border-gray-100 rounded-lg p-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {item.image ? (
                        <img src={item.image} alt={item.name} className="w-8 h-8 rounded object-cover border border-gray-200 shrink-0" />
                      ) : (
                        <div className="w-8 h-8 bg-gray-100 border border-gray-250 rounded flex items-center justify-center text-[9px] text-gray-400 shrink-0">No Img</div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-800 truncate">{item.name}</p>
                        <p className="text-[10px] text-gray-400">{item.size ? `Size: ${item.size} · ` : ""}Qty: {item.qty}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="font-bold text-gray-800">₹{(item.qty * (item.customerPrice || item.price || 0)).toLocaleString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Payment Method */}
            <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 text-xs">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">Default Mode</p>
              <div className="flex items-center gap-1.5 mb-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
                  📱 Online QR
                </span>
              </div>
              <p className="text-[11px] text-gray-500">Order transactions are paid directly via online UPI QR transfer.</p>
            </div>

            {/* Financial Status Summary */}
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-xl p-4 border border-indigo-100 grid grid-cols-3 gap-2 text-center shadow-inner">
              <div>
                <p className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider">Total Amount</p>
                <p className="text-sm font-extrabold text-gray-900 mt-0.5">₹{detailsModal.totalAmount?.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold text-green-600 uppercase tracking-wider">Received</p>
                <p className="text-sm font-extrabold text-green-700 mt-0.5">₹{(detailsModal.receivedAmount || 0).toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[9px] font-bold text-red-500 uppercase tracking-wider">Due</p>
                <p className="text-sm font-extrabold text-red-650 mt-0.5">₹{(detailsModal.dueAmount || 0).toLocaleString()}</p>
              </div>
              <div className="col-span-3 pt-2 border-t border-indigo-100 flex items-center justify-between text-left text-xs mt-1">
                <span className="font-bold text-gray-500">Status:</span>
                {getPaymentBadge(detailsModal.paymentStatus, detailsModal.dueAmount)}
              </div>
            </div>

            {/* Payment History */}
            <div>
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Payment Logs</p>
              {detailsModal.paymentHistory && detailsModal.paymentHistory.length > 0 ? (
                <div className="relative border-l border-indigo-100 ml-2.5 pl-4 space-y-4 py-1 text-xs">
                  {detailsModal.paymentHistory.map((pmt, i) => (
                    <div
                      key={i}
                      className="relative cursor-pointer group"
                      onClick={() => setPaymentDetailModal({ ...pmt, isFirst: i === 0 })}
                    >
                      <div className={`absolute -left-[21.5px] top-2.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm group-hover:scale-125 transition-transform ${pmt.status === "Rejected" ? "bg-red-500" : "bg-indigo-500"
                        }`} />
                      <div className={`transition-all duration-200 rounded-xl p-2.5 ${pmt.status === "Rejected"
                          ? "bg-red-50/60 border border-red-100/80 shadow-sm hover:from-red-100 hover:to-red-100"
                          : i === 0
                            ? "bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 shadow-sm hover:from-indigo-100 hover:to-purple-100"
                            : "hover:bg-gray-50 border border-transparent hover:border-gray-200"
                        }`}>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className={`text-xs ${pmt.status === "Rejected" ? "line-through text-gray-450 font-semibold" : "font-bold text-gray-800"}`}>
                              ₹{pmt.amount?.toLocaleString()}
                            </p>
                            {pmt.status === "Rejected" && (
                              <span className="inline-block font-extrabold text-[8px] uppercase tracking-wider bg-red-600 text-white px-1.5 py-0.5 rounded shadow-xs">
                                Rejected
                              </span>
                            )}
                            {i === 0 && pmt.status !== "Rejected" && (
                              <span className="inline-block font-extrabold text-[8px] uppercase tracking-wider bg-indigo-650 text-white px-1.5 py-0.5 rounded shadow-xs">
                                Initial
                              </span>
                            )}
                            <span className={`inline-block font-bold text-[9px] px-1.5 py-0.5 rounded border ${pmt.status === "Rejected"
                                ? "bg-red-50 text-red-700 border-red-100"
                                : pmt.method === "Online"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : pmt.method === "Cheque"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border-emerald-200"
                              }`}>
                              {pmt.method || "Online"}
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400 font-medium">
                            {new Date(pmt.date).toLocaleDateString("en-IN", { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                        {pmt.note && (
                          <p className={`text-[10px] mt-0.5 italic ${pmt.status === "Rejected" ? "text-red-600/90 font-medium" : "text-gray-500"}`}>
                            "{pmt.note}"
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-gray-50 rounded-lg p-2.5 text-center text-xs text-gray-400 border border-dashed border-gray-200">
                  No payment events logged yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Payment Details Modal */}
      {paymentDetailModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setPaymentDetailModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <h3 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                Payment Details
              </h3>
              <button
                onClick={() => setPaymentDetailModal(null)}
                className="p-1.5 rounded-lg hover:bg-gray-155 transition text-gray-400 hover:text-gray-755"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Info Body */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs bg-gray-50/70 border border-gray-100 rounded-xl p-3.5">
                <div>
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Amount Paid</p>
                  <p className="text-sm font-extrabold text-gray-955 mt-0.5">
                    ₹{paymentDetailModal.amount?.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Payment Method</p>
                  <span className={`inline-block font-extrabold text-[9px] px-2 py-0.5 rounded-full border mt-1 ${paymentDetailModal.status === "Rejected" ? "bg-red-50 text-red-700 border-red-200" :
                      paymentDetailModal.method === "Online" ? "bg-blue-50 text-blue-700 border-blue-200" :
                        paymentDetailModal.method === "Cheque" ? "bg-amber-50 text-amber-700 border-amber-200" :
                          "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}>
                    {paymentDetailModal.method || "Online"}{paymentDetailModal.status === "Rejected" ? " (Rejected)" : ""}
                  </span>
                </div>
                <div>
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Payment Date</p>
                  <p className="font-semibold text-gray-800 mt-0.5">
                    {new Date(paymentDetailModal.date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "numeric",
                      minute: "numeric",
                    })}
                  </p>
                </div>
                {paymentDetailModal.isFirst && (
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Payment Class</p>
                    <p className="font-bold text-indigo-600 mt-0.5">
                      Initial Order Payment
                    </p>
                  </div>
                )}
                {paymentDetailModal.note && (
                  <div className={`col-span-2 border-t pt-2.5 mt-0.5 ${paymentDetailModal.status === "Rejected" ? "border-red-100 bg-red-50/35 p-2 rounded-lg" : "border-gray-100"
                    }`}>
                    <p className={`font-semibold uppercase tracking-wider text-[10px] ${paymentDetailModal.status === "Rejected" ? "text-red-500" : "text-gray-400"
                      }`}>
                      {paymentDetailModal.status === "Rejected" ? "Rejection Reason" : "Note / Memo"}
                    </p>
                    <p className={`mt-0.5 italic text-[11px] leading-relaxed ${paymentDetailModal.status === "Rejected" ? "font-bold text-red-700" : "font-medium text-gray-800"
                      }`}>
                      "{paymentDetailModal.note}"
                    </p>
                  </div>
                )}
              </div>

              {/* Cheque Details Info */}
              {paymentDetailModal.method === "Cheque" && (
                <div className="grid grid-cols-2 gap-3 text-xs bg-amber-50/20 border border-amber-100/50 rounded-xl p-3.5">
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Cheque Number</p>
                    <p className="font-bold text-gray-800 mt-0.5">
                      {paymentDetailModal.chequeNumber || (detailsModal && detailsModal.chequeNumber) || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Bank Name</p>
                    <p className="font-bold text-gray-800 mt-0.5">
                      {paymentDetailModal.bankName || (detailsModal && detailsModal.bankName) || "—"}
                    </p>
                  </div>
                </div>
              )}

              {/* Image attachment */}
              {paymentDetailModal.method !== "Cash" && (paymentDetailModal.chequeImage || (paymentDetailModal.isFirst && detailsModal && detailsModal.chequeImage)) ? (
                <div className="space-y-2">
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">
                    {paymentDetailModal.method === "Cheque" ? "Cheque Leaf Attachment" : "Online QR Payment Receipt"}
                  </p>
                  <div className="border border-gray-100 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center p-1.5 shadow-inner">
                    <img
                      src={paymentDetailModal.chequeImage || detailsModal.chequeImage}
                      alt="Verification Receipt"
                      className="w-full rounded-lg object-contain max-h-64 select-none"
                    />
                  </div>
                </div>
              ) : (
                paymentDetailModal.method !== "Cash" && (
                  <div className="bg-gray-50 rounded-xl p-4 text-center text-xs text-gray-400 border border-dashed border-gray-200 font-medium">
                    No attachment image uploaded for this payment.
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  )
}