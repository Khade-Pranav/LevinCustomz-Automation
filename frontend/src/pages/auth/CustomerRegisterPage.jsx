import { useState, useEffect } from "react"
import { useNavigate, Link, useLocation } from "react-router-dom"
import hero from "../../assets/hero.png"
import toast from "react-hot-toast"
import api from "../../services/api"
import { MdPerson, MdEmail, MdLock, MdPhone, MdStorefront, MdVisibility, MdVisibilityOff } from "react-icons/md"

export default function CustomerRegisterPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({
    name: "", email: "", password: "", confirmPassword: "", contact: "",
  })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // If already logged in, redirect to appropriate page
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

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }))
    setErrors((er) => ({ ...er, [k]: "" }))
  }

  const validate = () => {
    const err = {}
    if (!form.name.trim())
      err.name = "Full name is required."
    else if (form.name.trim().length < 2)
      err.name = "Name must be at least 2 characters."

    if (!form.email.trim())
      err.email = "Email is required."
    else if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(form.email.trim()))
      err.email = "Enter a valid email address."

    if (!form.password.trim())
      err.password = "Password is required."
    else if (form.password.length < 6)
      err.password = "Password must be at least 6 characters."

    if (!form.confirmPassword.trim())
      err.confirmPassword = "Please confirm your password."
    else if (form.password !== form.confirmPassword)
      err.confirmPassword = "Passwords do not match."

    if (form.contact.trim()) {
      if (!/^(\+91|91|0)?[6-9]\d{9}$/.test(form.contact.trim().replace(/[\s-]/g, "")))
        err.contact = "Enter a valid Indian mobile number (e.g. +91 98201 11001)."
    }

    setErrors(err)
    return Object.keys(err).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!validate()) return
    setLoading(true)
    try {
      const res = await api.post("/auth/register", {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
        contact: form.contact.trim(),
      })
      // Auto-login after registration
      localStorage.setItem("token", res.data.token)
      localStorage.setItem("user", JSON.stringify(res.data.user))
      toast.success(`Welcome to Levin Customz, ${res.data.user.name}! 🎉`)
      const redirectState = location.state?.fromCart ? { state: { tab: "cart" } } : undefined
      setTimeout(() => navigate("/", redirectState), 1200)
    } catch (err) {
      const msg = err.response?.data?.message || "Registration failed. Please try again."
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const inputClass = (k) =>
    `w-full pl-9 pr-4 py-2.5 text-sm border rounded-xl placeholder-gray-400 focus:outline-none focus:ring-2 transition ${errors[k]
      ? "border-red-400 focus:ring-red-300 text-gray-900"
      : "border-gray-200 focus:ring-indigo-500 text-gray-900"
    }`

  return (
    <div className="min-h-screen flex bg-white">

      {/* Left Panel */}
      <div className="hidden lg:flex w-1/2 bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 items-center justify-center p-12 relative overflow-hidden">
        {/* Decorative blobs */}
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-pink-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-72 h-72 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-md text-center z-10">
          <div className="w-20 h-20 bg-white/10 rounded-3xl flex items-center justify-center mx-auto mb-6 border border-white/20">
            <MdStorefront size={36} className="text-white" />
          </div>
          <img src={hero} alt="Levin Customz" className="w-40 mx-auto mb-6 object-contain opacity-90" />
          <h2 className="text-2xl font-bold text-white mb-3">Shop LED Products</h2>
          <p className="text-indigo-300 text-sm leading-relaxed">
            Create your free account and browse our entire catalog of premium LED lighting solutions.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-3 text-left">
            {["Browse full catalog", "Exclusive MRP prices", "Order tracking", "Account dashboard"].map((f) => (
              <div key={f} className="flex items-center gap-2 bg-white/5 rounded-xl px-3 py-2 border border-white/10">
                <span className="w-1.5 h-1.5 rounded-full bg-pink-400 shrink-0" />
                <span className="text-xs text-indigo-200 font-medium">{f}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Panel — Form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">

          {/* Mobile logo */}
          <div className="lg:hidden mb-8 text-center">
            <img src={hero} alt="Levin Customz" className="w-20 mx-auto mb-3 object-contain" />
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-1">Create account</h1>
          <p className="text-sm text-gray-500 mb-8">Join Levin Customz — it's free!</p>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>

            {/* Full Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Full Name <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdPerson className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="e.g. Rahul Sharma"
                  value={form.name}
                  onChange={set("name")}
                  className={inputClass("name")}
                />
              </div>
              {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdEmail className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={set("email")}
                  className={inputClass("email")}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
            </div>

            {/* Phone (optional) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Mobile <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <div className="relative">
                <MdPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="tel"
                  placeholder="+91 98201 11001"
                  value={form.contact}
                  onChange={set("contact")}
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
                  placeholder="Min. 6 characters"
                  value={form.password}
                  onChange={set("password")}
                  className={`${inputClass("password")} pr-10`}
                />
                {form.password && (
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

            {/* Confirm Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Confirm Password <span className="text-red-500">*</span></label>
              <div className="relative">
                <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={set("confirmPassword")}
                  onKeyDown={(e) => e.key === "Enter" && handleSubmit(e)}
                  className={`${inputClass("confirmPassword")} pr-10`}
                />
                {form.confirmPassword && (
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                  >
                    {showConfirmPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
                  </button>
                )}
              </div>
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-500">{errors.confirmPassword}</p>}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold py-2.5 rounded-xl transition shadow-sm mt-2"
            >
              {loading ? "Creating account…" : "Create Account"}
            </button>
          </form>

          <p className="mt-6 text-sm text-center text-gray-500">
            Already have an account?{" "}
            <Link to="/login" state={location.state} className="text-indigo-600 font-semibold hover:underline">
              Sign in
            </Link>
          </p>
          <p className="mt-3 text-center">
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
