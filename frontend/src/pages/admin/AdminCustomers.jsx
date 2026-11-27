import { useEffect, useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  MdAdd, MdEdit, MdDelete, MdClose,
  MdPerson, MdEmail, MdPhone, MdLock, MdSearch,
  MdCheck, MdOutlineBlock, MdCheckCircle, MdCancel,
  MdShoppingCart, MdHistory,
} from "react-icons/md"

// ── helpers ───────────────────────────────────────────────────────────────────
const AVATAR_COLORS = [
  "bg-violet-600", "bg-indigo-600", "bg-blue-600",
  "bg-emerald-600", "bg-rose-600", "bg-amber-600",
  "bg-cyan-600", "bg-fuchsia-600",
]
const avatarColor = (name = "") =>
  AVATAR_COLORS[(name || "").charCodeAt(0) % AVATAR_COLORS.length] || "bg-indigo-600"

// ── Validation rules ──────────────────────────────────────────────────────────
const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
const PHONE_RE = /^(\+91|91|0)?[6-9]\d{9}$/

const checkEmail = (v) => EMAIL_RE.test((v || "").trim())
const checkPhone = (v) => {
  const stripped = (v || "").trim().replace(/[\s-]/g, "")
  return stripped === "" ? null : PHONE_RE.test(stripped)
}

// ── Inline validation badge (✓ / ✗) ─────────────────────────────────────────
function ValidationIcon({ valid }) {
  if (valid === null || valid === undefined) return null
  return valid
    ? <MdCheckCircle size={16} className="text-green-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    : <MdCancel size={16} className="text-red-400   absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
}

// ── FormModal — Add / Edit Customer ──────────────────────────────────────────
function FormModal({ initial, onClose, onSaved }) {
  const isEdit = Boolean(initial)
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    email: initial?.email ?? "",
    password: "",
    contact: initial?.contact ?? "",
  })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const firstRef = useRef(null)

  useEffect(() => { firstRef.current?.focus() }, [])

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setTouched((t) => ({ ...t, [field]: true }))
    setErrors((er) => ({ ...er, [field]: "" }))
  }

  const emailValid = touched.email ? checkEmail(form.email) : null
  const phoneResult = touched.contact ? checkPhone(form.contact) : null

  const validate = () => {
    const err = {}

    if (!form.name.trim()) {
      err.name = "Name is required"
    } else if (form.name.trim().length < 2) {
      err.name = "Name must be at least 2 characters"
    }

    if (!form.email.trim()) {
      err.email = "Email is required"
    } else if (!checkEmail(form.email)) {
      err.email = "Enter a valid email (e.g. name@domain.com)"
    }

    if (!isEdit && !form.password.trim()) {
      err.password = "Password is required"
    } else if (form.password && form.password.length < 6) {
      err.password = "Password must be at least 6 characters"
    }

    if (form.contact.trim()) {
      if (checkPhone(form.contact) === false) {
        err.contact = "Enter a valid Indian mobile number (e.g. +91 98201 11001)"
      }
    }

    setErrors(err)
    return Object.keys(err).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setTouched({ name: true, email: true, password: true, contact: true })
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        contact: form.contact.trim(),
      }
      if (form.password) payload.password = form.password

      let res
      if (isEdit) {
        res = await api.put(`/customers/${initial._id}`, payload)
        toast.success("Customer updated")
      } else {
        // Admin manually registers a customer
        res = await api.post("/auth/register", payload)
        toast.success("Customer registered successfully")
      }
      // The API payload format returns different wrappers, extract appropriately
      const data = res.data.user ? res.data.user : res.data
      onSaved(data, isEdit)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save customer")
    } finally {
      setSaving(false)
    }
  }

  const borderClass = (field, liveValid) => {
    if (errors[field]) return "border-red-400   focus:ring-red-300"
    if (liveValid === true) return "border-green-400 focus:ring-green-300"
    if (liveValid === false) return "border-red-400   focus:ring-red-300"
    return "border-gray-200 focus:ring-gray-900 focus:border-transparent"
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">{isEdit ? "Edit Customer" : "Add Customer"}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition">
            <MdClose size={20} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Name */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Full Name *</label>
            <div className="relative">
              <MdPerson className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                ref={firstRef}
                type="text"
                placeholder="e.g. Aman Shah"
                value={form.name}
                onChange={set("name")}
                className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-0 transition ${borderClass("name")}`}
              />
            </div>
            {errors.name && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.name}</p>}
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Email Address *</label>
            <div className="relative">
              <MdEmail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="e.g. customer@example.com"
                value={form.email}
                onChange={set("email")}
                className={`w-full pl-10 pr-10 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-0 transition ${borderClass("email", emailValid)}`}
              />
              <ValidationIcon valid={emailValid} />
            </div>
            {errors.email && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.email}</p>}
          </div>

          {/* Mobile */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">Mobile Number</label>
            <div className="relative">
              <MdPhone className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="tel"
                placeholder="e.g. +91 98201 11001 (optional)"
                value={form.contact}
                onChange={set("contact")}
                className={`w-full pl-10 pr-10 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-0 transition ${borderClass("contact", phoneResult)}`}
              />
              <ValidationIcon valid={phoneResult} />
            </div>
            {errors.contact && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.contact}</p>}
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
              {isEdit ? "New Password" : "Password *"}
              {isEdit && <span className="text-gray-400 font-normal lowercase"> (leave blank to keep current)</span>}
            </label>
            <div className="relative">
              <MdLock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="password"
                placeholder={isEdit ? "Change password" : "At least 6 characters"}
                value={form.password}
                onChange={set("password")}
                className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:ring-2 focus:ring-offset-0 transition ${borderClass("password")}`}
              />
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-500 font-semibold">{errors.password}</p>}
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 transition"
            >
              {saving ? "Saving…" : isEdit ? "Save Changes" : "Register"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteConfirm({ customer, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false)
  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/customers/${customer._id}`)
      toast.success(`${customer.name} removed successfully`)
      onDeleted(customer._id)
      onClose()
    } catch {
      toast.error("Failed to remove customer")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 text-center shadow-2xl">
        <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4 text-red-600">
          <MdDelete size={24} />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-1">Remove Customer?</h3>
        <p className="text-sm text-gray-500 mb-6">
          Are you sure you want to permanently delete <strong>{customer.name}</strong>?<br />
          This action cannot be undone.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition"
          >
            {deleting ? "Removing…" : "Yes, Remove"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Deactivate Confirm Modal ───────────────────────────────────────────────────
function DeactivateConfirm({ customer, onClose, onConfirmed }) {
  const [updating, setUpdating] = useState(false)
  const handleDeactivate = async () => {
    setUpdating(true)
    try {
      await onConfirmed()
      onClose()
    } catch {
      // toast error handled in parent
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 text-center shadow-2xl">
        <div className="w-12 h-12 rounded-full bg-orange-50 flex items-center justify-center mx-auto mb-4 text-orange-600">
          <MdOutlineBlock size={24} />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-1">Deactivate Customer?</h3>
        <p className="text-sm text-gray-500 mb-6">
          Are you sure you want to deactivate <strong>{customer.name}</strong>? They will be locked out and won't be able to log in or browse products.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
          >
            Cancel
          </button>
          <button
            onClick={handleDeactivate}
            disabled={updating}
            className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 transition"
          >
            {updating ? "Deactivating…" : "Yes, Deactivate"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── OrderHistoryDrawer ─────────────────────────────────────────────────────────
function OrderHistoryDrawer({ customer, onClose, onViewAll }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/customers/${customer._id}/orders`)
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load orders"))
      .finally(() => setLoading(false))
  }, [customer._id])

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const totalRevenue = orders
    .filter((o) => o.status === "Approved")
    .reduce((s, o) => s + (o.totalAmount || 0), 0)

  const statusStyle = {
    "Approved": "bg-green-100 text-green-700",
    "Pending": "bg-orange-100 text-orange-700",
    "Rejected": "bg-red-100 text-red-700",
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-45 bg-black/40"
        style={{ backdropFilter: "blur(2px)", zIndex: 40 }}
        onClick={onClose}
      />
      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white shadow-2xl flex flex-col animate-slideIn" style={{ zIndex: 50 }}>
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-100">
          <div className={`w-10 h-10 rounded-full ${avatarColor(customer.name)} flex items-center justify-center shrink-0`}>
            <span className="text-white font-bold text-sm">{(customer.name || "C")[0]}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{customer.name}</p>
            <p className="text-xs text-gray-400">{customer.email}</p>
          </div>
          <button
            onClick={onViewAll}
            className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition mr-1"
            title="View all customer orders"
          >
            View All Orders <span className="text-base leading-none">›</span>
          </button>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-500">
            <MdClose size={18} />
          </button>
        </div>

        {/* Stats */}
        {!loading && orders.length > 0 && (
          <div className="grid grid-cols-3 gap-px bg-gray-100 border-b border-gray-100">
            {[
              { label: "Total Orders", value: orders.length },
              { label: "Approved", value: orders.filter((o) => o.status === "Approved").length },
              { label: "Revenue", value: `₹${totalRevenue.toLocaleString()}` },
            ].map((s) => (
              <div key={s.label} className="bg-white px-4 py-3 text-center">
                <p className="text-lg font-bold text-gray-900">{s.value}</p>
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Orders list */}
        <div className="flex-1 overflow-y-auto p-6">
          <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Order History</h3>
          {loading ? (
            <p className="text-sm text-gray-400">Loading orders…</p>
          ) : orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <MdHistory size={26} className="text-gray-400" />
              </div>
              <p className="text-sm font-medium text-gray-500">No orders yet</p>
              <p className="text-xs text-gray-400 mt-1">This customer hasn't placed any orders.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o._id}
                  onClick={onViewAll}
                  className="bg-gray-50 rounded-xl p-4 border border-gray-100 cursor-pointer hover:bg-gray-100 hover:border-gray-200 active:scale-[0.99] transition"
                  title="Click to view all orders for this customer"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-xs font-black text-gray-400 uppercase tracking-wide">ID: #{o._id.slice(-6).toUpperCase()}</p>
                      <p className="text-sm font-black text-gray-900 mt-0.5">
                        ₹{o.totalAmount?.toLocaleString()}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(o.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${statusStyle[o.status] || "bg-gray-150 text-gray-550"}`}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                  {/* Products */}
                  {o.products?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {o.products.map((item, i) => (
                        <span key={i} className="text-[11px] bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                          {item.name} × {item.qty}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdminCustomers() {
  const navigate = useNavigate()
  const [customers, setCustomers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState("all")
  const [toggling, setToggling] = useState(null)

  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deactivateTarget, setDeactivateTarget] = useState(null)
  const [historyTarget, setHistoryTarget] = useState(null)

  useEffect(() => {
    api.get("/customers")
      .then((res) => setCustomers(res.data))
      .catch(() => toast.error("Failed to load customers"))
      .finally(() => setLoading(false))
  }, [])

  const handleSaved = (saved, isEdit) => {
    if (isEdit) {
      setCustomers((prev) => prev.map((c) => c._id === saved._id ? saved : c))
    } else {
      setCustomers((prev) => [saved, ...prev])
    }
  }

  const handleDeleted = (id) => {
    setCustomers((prev) => prev.filter((c) => c._id !== id))
  }

  const executeToggle = async (c, nextStatus) => {
    setToggling(c._id)
    try {
      const res = await api.put(`/customers/${c._id}`, { isActive: nextStatus })
      setCustomers((prev) => prev.map((x) => x._id === c._id ? res.data : x))
      toast.success(res.data.isActive ? `${c.name} activated` : `${c.name} deactivated`)
    } catch {
      toast.error("Failed to update status")
    } finally {
      setToggling(null)
    }
  }

  const handleToggle = async (c) => {
    if (c.isActive) {
      setDeactivateTarget(c)
    } else {
      await executeToggle(c, true)
    }
  }

  // Filters and search logic
  const filtered = customers.filter((c) => {
    const matchSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      (c.contact || "").includes(search)
    const matchStatus =
      filterStatus === "all" ? true :
        filterStatus === "active" ? c.isActive :
          !c.isActive
    return matchSearch && matchStatus
  })

  const activeCount = customers.filter((c) => c.isActive).length
  const inactiveCount = customers.filter((c) => !c.isActive).length

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />

      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
          {/* Page Header */}
          <div className="flex items-start justify-between mb-6 flex-wrap gap-4 pr-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Customers</h1>
              <p className="text-sm text-gray-500">Manage the registered customer base — view accounts, edit profiles, toggle active status, and remove users</p>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-gray-900 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-gray-700 transition"
            >
              <MdAdd size={18} /> Add Customer
            </button>
          </div>

          {/* Filters and search panel */}
          <div className="flex gap-3 mb-6 flex-wrap items-center">
            {[
              { label: "All", count: customers.length, value: "all", color: "bg-gray-900 text-white" },
              { label: "Active", count: activeCount, value: "active", color: "bg-green-600 text-white" },
              { label: "Inactive", count: inactiveCount, value: "inactive", color: "bg-red-500 text-white" },
            ].map((f) => (
              <button
                key={f.value}
                onClick={() => setFilterStatus(f.value)}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${filterStatus === f.value
                    ? `${f.color} border-transparent shadow-sm`
                    : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"
                  }`}
              >
                {f.label}
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${filterStatus === f.value ? "bg-white/20" : "bg-gray-100 text-gray-500"
                  }`}>
                  {f.count}
                </span>
              </button>
            ))}

            {/* Search Input */}
            <div className="relative ml-auto">
              <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search name, email, phone…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-4 py-1.5 text-xs border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition w-56 bg-white"
              />
            </div>
          </div>

          {/* Grid Content */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse">
                  <div className="flex gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full bg-gray-200 shrink-0" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="h-3 bg-gray-200 rounded w-3/4" />
                      <div className="h-2.5 bg-gray-100 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="h-2.5 bg-gray-100 rounded w-full" />
                    <div className="h-2.5 bg-gray-100 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
                <MdPerson size={28} className="text-gray-400" />
              </div>
              <p className="text-sm font-semibold text-gray-700 mb-1">
                {search || filterStatus !== "all" ? "No customers match your filters" : "No customers registered yet"}
              </p>
              <p className="text-xs text-gray-400 mb-4">
                {search || filterStatus !== "all" ? "Try adjusting your search query." : "Self-registered accounts will automatically appear here."}
              </p>
              {!search && filterStatus === "all" && (
                <button
                  onClick={() => setShowForm(true)}
                  className="flex items-center gap-2 bg-gray-900 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-gray-700 transition"
                >
                  <MdAdd size={16} /> Add Customer
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((c) => (
                <div
                  key={c._id}
                  className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-4 transition ${c.isActive ? "border-gray-100" : "border-red-100 opacity-75"
                    }`}
                >
                  {/* Top Header Card row */}
                  <div className="flex items-start gap-3">
                    <div className={`w-12 h-12 rounded-full ${avatarColor(c.name)} flex items-center justify-center shrink-0`}>
                      <span className="text-white font-bold text-base">{(c.name || "C")[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900 truncate">{c.name}</p>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${c.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
                          }`}>
                          {c.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 truncate mt-0.5">{c.email}</p>
                    </div>
                  </div>

                  {/* Details block */}
                  <div className="space-y-2">
                    {c.contact && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <MdPhone size={14} className="text-gray-400 shrink-0" />
                        <span>{c.contact}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <MdShoppingCart size={14} className="text-gray-400 shrink-0" />
                      <span>Cart: <strong className="text-gray-800">{c.cart?.length || 0}</strong> products</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <MdPerson size={14} className="shrink-0" />
                      <span>Joined {c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Pending"}</span>
                    </div>
                  </div>

                  {/* Action buttons row */}
                  <div className="flex items-center gap-2 pt-1 border-t border-gray-50">
                    {/* Orders — open side drawer */}
                    <button
                      onClick={() => setHistoryTarget(c)}
                      className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-900 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition"
                      title="View order history"
                    >
                      <MdHistory size={15} /> Orders
                    </button>

                    {/* Edit */}
                    <button
                      onClick={() => setEditTarget(c)}
                      className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition"
                      title="Edit details"
                    >
                      <MdEdit size={15} /> Edit
                    </button>

                    {/* Toggle status */}
                    <button
                      onClick={() => handleToggle(c)}
                      disabled={toggling === c._id}
                      className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition disabled:opacity-50 ${c.isActive
                          ? "text-orange-600 hover:bg-orange-50"
                          : "text-green-600 hover:bg-green-50"
                        }`}
                      title={c.isActive ? "Deactivate" : "Activate"}
                    >
                      {c.isActive ? <MdOutlineBlock size={15} /> : <MdCheck size={15} />}
                      {toggling === c._id ? "…" : c.isActive ? "Deactivate" : "Activate"}
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => setDeleteTarget(c)}
                      className="ml-auto flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition"
                      title="Delete customer"
                    >
                      <MdDelete size={15} />
                    </button>
                  </div>
                </div>
              ))}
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

      {/* ── Modals ── */}
      {showForm && (
        <FormModal
          initial={null}
          onClose={() => setShowForm(false)}
          onSaved={(saved) => handleSaved(saved, false)}
        />
      )}
      {editTarget && (
        <FormModal
          initial={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={(saved) => handleSaved(saved, true)}
        />
      )}
      {deleteTarget && (
        <DeleteConfirm
          customer={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleDeleted}
        />
      )}
      {deactivateTarget && (
        <DeactivateConfirm
          customer={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
          onConfirmed={() => executeToggle(deactivateTarget, false)}
        />
      )}
      {historyTarget && (
        <OrderHistoryDrawer
          customer={historyTarget}
          onClose={() => setHistoryTarget(null)}
          onViewAll={() => {
            setHistoryTarget(null)
            navigate(`/admin/customer-orders?customer=${historyTarget._id}&name=${encodeURIComponent(historyTarget.name)}`)
          }}
        />
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: scale(.96) }
          to   { opacity: 1; transform: scale(1) }
        }
        @keyframes slideIn {
          from { transform: translateX(100%) }
          to   { transform: translateX(0) }
        }
        .animate-fadeIn  { animation: fadeIn  .15s ease-out both }
        .animate-slideIn { animation: slideIn .25s cubic-bezier(.25,.46,.45,.94) both }
      `}</style>
    </div>
  )
}
