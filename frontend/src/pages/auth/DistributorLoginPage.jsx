import { useState, useEffect } from "react"
import { useNavigate, Link } from "react-router-dom"
import hero from "../../assets/hero.png"
import toast from "react-hot-toast"
import api from "../../services/api"
import { MdPhone, MdLock, MdLogin, MdStorefront, MdVisibility, MdVisibilityOff } from "react-icons/md"

function DistributorLogin() {
  const navigate = useNavigate()
  const [shopName, setShopName] = useState("")
  const [contact, setContact] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState({})
  const [blockedMsg, setBlockedMsg] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  // If already logged in, redirect to distributor dashboard
  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}") || {}
      const token = localStorage.getItem("token")
      const userId = user._id || user.id
      if (userId && token) {
        if (user.role === "distributor") {
          navigate("/distributor/home", { replace: true })
        } else if (user.role === "admin") {
          navigate("/admin/dashboard", { replace: true })
        } else {
          navigate("/", { replace: true })
        }
      }
    } catch {
      localStorage.removeItem("user")
      localStorage.removeItem("token")
    }
  }, [navigate])

  const validate = () => {
    const newErrors = {}
    if (!shopName.trim()) {
      newErrors.shopName = "Shop Name is required."
    } else if (!/^[a-z0-9_]+$/.test(shopName.trim())) {
      newErrors.shopName = "Shop Name must be lowercase letters, numbers, and underscores only (no spaces or special characters)."
    }
    if (!contact.trim()) {
      newErrors.contact = "Mobile Number is required."
    } else if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(contact.trim().replace(/[\s-]/g, ""))) {
      newErrors.contact = "Enter a valid Indian mobile number."
    }
    if (!password.trim()) {
      newErrors.password = "Password is required."
    } else if (password.length < 6) {
      newErrors.password = "Password must be at least 6 characters."
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleLogin = async () => {
    if (!validate()) return
    setBlockedMsg("")
    setLoading(true)
    try {
      const res = await api.post("/distributors/login", {
        shopName: shopName.trim(),
        contact: contact.trim(),
        password: password
      })
      localStorage.setItem("token", res.data.token)
      localStorage.setItem("user", JSON.stringify(res.data.user))
      localStorage.setItem("distributorNotifications", "[]")
      localStorage.setItem("lastSeenTime", String(Date.now()))
      localStorage.setItem("distributorLoginTime", String(Date.now()))
      toast.success(`Welcome back, ${res.data.user.name}!`)
      setTimeout(() => navigate("/distributor/home"), 1200)
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid shop name, mobile number, or password."
      if (err.response?.status === 403) {
        setBlockedMsg(msg)
      } else {
        toast.error(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  const inputClass = (field) =>
    `w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl placeholder-gray-400 focus:outline-none focus:ring-2 transition ${errors[field]
      ? "border-red-400 focus:ring-red-300 text-gray-900"
      : "border-gray-200 focus:ring-indigo-500 text-gray-900"
    }`

  return (
    <div className="min-h-screen flex bg-white font-sans">

      {/* ── Left Panel — dark gradient ── */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 items-center justify-center p-12 relative overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-pink-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-md text-center z-10">
          <div className="w-20 h-20 bg-white/10 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-white/20">
            <MdStorefront size={36} className="text-white" />
          </div>
          <img src={hero} alt="Levin Customz" className="w-40 mx-auto mb-6 object-contain opacity-90" />
          <h2 className="text-2xl font-bold text-white mb-3">Levin Customz</h2>
          <p className="text-indigo-300 text-sm leading-relaxed">
            Distributor Login Panel — access bulk lighting prices, coordinate catalog inventory, and check past order receipts.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-left">
            {["Premium pricing", "Bulk orders", "Active cart sync", "Cheque uploading"].map((f) => (
              <div key={f} className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2 border border-white/10">
                <span className="w-1.5 h-1.5 rounded-full bg-pink-400 shrink-0" />
                <span className="text-xs text-indigo-200 font-medium">{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right Panel — Form ── */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">

          {/* Mobile logo */}
          <div className="lg:hidden mb-8 text-center">
            <img src={hero} alt="Levin Customz" className="w-20 mx-auto mb-3 object-contain" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-1">Distributor Login</h1>
          <p className="text-sm text-gray-500 mb-8">Access the Levin Customz distributor network</p>

          <div className="space-y-4">

            {/* Shop Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Shop Name <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdStorefront className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="e.g. kumar_electricals"
                  value={shopName}
                  onChange={(e) => {
                    setShopName(e.target.value)
                    setBlockedMsg("")
                    if (errors.shopName) setErrors((p) => ({ ...p, shopName: "" }))
                  }}
                  className={inputClass("shopName")}
                />
              </div>
              {errors.shopName && <p className="mt-1 text-xs text-red-500">{errors.shopName}</p>}
            </div>

            {/* Mobile Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Mobile Number <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="tel"
                  placeholder="e.g. +91 98201 11001"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value)
                    setBlockedMsg("")
                    if (errors.contact) setErrors((p) => ({ ...p, contact: "" }))
                  }}
                  className={inputClass("contact")}
                />
              </div>
              {errors.contact && <p className="mt-1 text-xs text-red-500">{errors.contact}</p>}
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Password <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setBlockedMsg("")
                    if (errors.password) setErrors((p) => ({ ...p, password: "" }))
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  className={`${inputClass("password")} pr-10`}
                />
                {password && (
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                  >
                    {showPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
                  </button>
                )}
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
            </div>

            {/* Deactivated account banner */}
            {blockedMsg && (
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <span className="text-red-500 mt-0.5 text-base leading-none shrink-0">🚫</span>
                <div>
                  <p className="text-sm font-semibold text-red-700">Account Deactivated</p>
                  <p className="text-xs text-red-600 mt-0.5">{blockedMsg}</p>
                </div>
              </div>
            )}

            <button
              onClick={handleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-xl transition shadow-sm mt-2"
            >
              <MdLogin size={16} />
              {loading ? "Signing in…" : "Sign In"}
            </button>
          </div>

          {/* Customer login redirection / back to storefront */}
          <div className="mt-6 flex flex-col gap-2 items-center text-sm text-gray-500">
            <p>
              Are you a Customer?{" "}
              <Link to="/login" className="text-indigo-600 font-semibold hover:underline">
                Customer Sign In
              </Link>
            </p>
            <p className="mt-2">
              <Link to="/" className="text-xs text-gray-400 hover:text-gray-600 transition">
                ← Back to store
              </Link>
            </p>
          </div>

          <p className="mt-8 text-xs text-center text-gray-400">
            © {new Date().getFullYear()} Levin Customz. All rights reserved.
          </p>
        </div>
      </div>

      {/* ── Right Panel — dark gradient (desktop view) ── */}

    </div>
  )
}

export default DistributorLogin
