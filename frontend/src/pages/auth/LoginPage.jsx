import { useState, useEffect } from "react"
import { useNavigate, Link, useLocation } from "react-router-dom"
import hero from "../../assets/hero.png"
import toast from "react-hot-toast"
import api from "../../services/api"
import { MdEmail, MdLock, MdLogin, MdStorefront, MdVisibility, MdVisibilityOff } from "react-icons/md"

function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [blockedMsg, setBlockedMsg] = useState("")
  const [loading, setLoading] = useState(false)

  // If already logged in, redirect to their dashboard
  useEffect(() => {
    try {
      const user = JSON.parse(localStorage.getItem("user") || "{}") || {}
      const token = localStorage.getItem("token")
      const userId = user._id || user.id
      if (userId && token) {
        const dest =
          user.role === "admin" ? "/admin/dashboard" :
            user.role === "distributor" ? "/distributor/home" :
              "/"
        const redirectState = (user.role === "customer" && location.state?.fromCart) ? { state: { tab: "cart" } } : undefined
        navigate(dest, { replace: true, ...redirectState })
      }
    } catch {
      localStorage.removeItem("user")
      localStorage.removeItem("token")
    }
  }, [navigate, location.state])

  const validate = () => {
    const newErrors = {}
    if (!email.trim()) newErrors.email = "Email is required."
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) newErrors.email = "Enter a valid email address."
    if (!password.trim()) newErrors.password = "Password is required."
    else if (password.length < 6) newErrors.password = "Password must be at least 6 characters."
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleLogin = async () => {
    if (!validate()) return
    setBlockedMsg("")
    setLoading(true)
    try {
      const res = await api.post("/auth/login", { email, password })
      localStorage.setItem("token", res.data.token)
      localStorage.setItem("user", JSON.stringify(res.data.user))
      const role = res.data.user.role
      if (role === "admin") {
        localStorage.setItem("adminNotifications", "[]")
        localStorage.setItem("adminLastSeenTime", String(Date.now()))
        localStorage.setItem("adminLoginTime", String(Date.now()))
      }
      toast.success(`Welcome back, ${res.data.user.name}!`)
      const dest =
        role === "admin" ? "/admin/dashboard" :
          role === "distributor" ? "/distributor/home" :
            "/"
      const redirectState = (role === "customer" && location.state?.fromCart) ? { state: { tab: "cart" } } : undefined
      setTimeout(() => navigate(dest, redirectState), 1200)
    } catch (err) {
      const msg = err.response?.data?.message || "Invalid email or password."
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
    <div className="min-h-screen flex bg-white">

      {/* ── Left Panel — dark gradient matching Register page ── */}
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
            Manage your LED product inventory, distributor orders, and payments — all in one place.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-left">
            {["Product catalog", "Order management", "Distributor portal", "Real-time analytics"].map((f) => (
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

          <h1 className="text-2xl font-bold text-gray-900 mb-1">Welcome back</h1>
          <p className="text-sm text-gray-500 mb-8">Sign in to your account to continue</p>

          <div className="space-y-4">

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdEmail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setBlockedMsg("")
                    if (errors.email) setErrors((p) => ({ ...p, email: "" }))
                  }}
                  className={inputClass("email")}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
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

          {/* Register link */}
          <p className="mt-6 text-sm text-center text-gray-500">
            New customer?{" "}
            <Link to="/customer/register" state={location.state} className="text-indigo-600 font-semibold hover:underline">
              Create an account
            </Link>
          </p>

          {/* Distributor redirection */}
          <p className="mt-2 text-sm text-center text-gray-500">
            Are you a Distributor?{" "}
            <Link to="/distributor/login" className="text-indigo-600 font-semibold hover:underline">
              Distributor Sign In
            </Link>
          </p>

          {/* Back to storefront */}
          <p className="mt-4 text-center">
            <Link to="/" className="text-xs text-gray-400 hover:text-gray-600 transition">
              ← Back to store
            </Link>
          </p>

          <p className="mt-8 text-xs text-center text-gray-400">
            © {new Date().getFullYear()} Levin Customz. All rights reserved.
          </p>
        </div>
      </div>

    </div>
  )
}

export default Login
