import { useEffect, useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  MdAdd, MdEdit, MdDelete, MdHistory, MdClose,
  MdPerson, MdPhone, MdLocationOn, MdLock, MdSearch,
  MdCheck, MdOutlineBlock, MdCheckCircle, MdCancel, MdStorefront,
  MdVisibility, MdVisibilityOff,
} from "react-icons/md"

// ── helpers ───────────────────────────────────────────────────────────────────
const statusStyle = {
  "Approved": "bg-green-100 text-green-700",
  "Pending Verification": "bg-orange-100 text-orange-700",
  "Rejected": "bg-red-100 text-red-700",
}

const AVATAR_COLORS = [
  "bg-violet-600", "bg-indigo-600", "bg-blue-600",
  "bg-emerald-600", "bg-rose-600", "bg-amber-600",
  "bg-cyan-600", "bg-fuchsia-600",
]
const avatarColor = (name = "") =>
  AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]

// ── Validation rules ──────────────────────────────────────────────────────────
const PHONE_RE = /^(\+91|91|0)?[6-9]\d{9}$/
const checkPhone = (v) => {
  const stripped = v.trim().replace(/[\s-]/g, "")
  return stripped === "" ? null : PHONE_RE.test(stripped) // null = empty (no icon)
}

// ── Inline validation badge (✓ / ✗) ─────────────────────────────────────────
function ValidationIcon({ valid }) {
  if (valid === null || valid === undefined) return null
  return valid
    ? <MdCheckCircle size={16} className="text-green-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
    : <MdCancel size={16} className="text-red-400   absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
}

// ── FormModal — Add / Edit distributor ───────────────────────────────────────
function FormModal({ initial, onClose, onSaved }) {
  const isEdit = Boolean(initial)
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    shopName: initial?.shopName ?? "",
    password: "",
    contact: initial?.contact ?? "",
    area: initial?.area ?? "",
  })
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({}) // track which fields user has interacted with
  const [showPassword, setShowPassword] = useState(false)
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

  // Live validity states (only shown after user touches the field)
  const shopNameValid = touched.shopName
    ? (form.shopName.trim().length >= 2 && /^[a-z0-9_]+$/.test(form.shopName.trim()))
    : null
  const phoneResult = touched.contact ? checkPhone(form.contact) : null

  const validate = () => {
    const err = {}

    if (!form.name.trim()) {
      err.name = "Name is required"
    } else if (form.name.trim().length < 2) {
      err.name = "Name must be at least 2 characters"
    }

    if (!form.shopName.trim()) {
      err.shopName = "Shop Name is required"
    } else if (form.shopName.trim().length < 2) {
      err.shopName = "Shop Name must be at least 2 characters"
    } else if (!/^[a-z0-9_]+$/.test(form.shopName.trim())) {
      err.shopName = "Shop Name must be lowercase letters, numbers, and underscores only (no spaces or special characters)"
    }

    if (!isEdit && !form.password.trim()) {
      err.password = "Password is required"
    } else if (form.password && form.password.length < 6) {
      err.password = "Password must be at least 6 characters"
    }

    if (!form.contact.trim()) {
      err.contact = "Mobile Number is required"
    } else if (checkPhone(form.contact) === false) {
      err.contact = "Enter a valid Indian mobile number (e.g. +91 98201 11001)"
    }

    setErrors(err)
    return Object.keys(err).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    // mark all fields touched so icons show on submit
    setTouched({ name: true, shopName: true, password: true, contact: true, area: true })
    if (!validate()) return
    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        shopName: form.shopName.trim(),
        contact: form.contact.trim(),
        area: form.area.trim(),
      }
      if (form.password) payload.password = form.password

      let res
      if (isEdit) {
        res = await api.put(`/users/${initial._id}`, payload)
        toast.success("Distributor updated")
      } else {
        payload.password = form.password
        res = await api.post("/users", payload)
        toast.success("Distributor created")
      }
      onSaved(res.data, isEdit)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save distributor")
    } finally {
      setSaving(false)
    }
  }

  // Dynamic border class based on live validity
  const borderClass = (field, liveValid) => {
    if (errors[field]) return "border-red-400   focus:ring-red-300"
    if (liveValid === true) return "border-green-400 focus:ring-green-300"
    if (liveValid === false) return "border-red-400   focus:ring-red-300"
    return "border-gray-200 focus:ring-gray-900 focus:border-transparent"
  }

  const inputClass = (field, liveValid) =>
    `w-full border rounded-xl px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400
    focus:outline-none focus:ring-2 transition ${borderClass(field, liveValid)}`

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden animate-fadeIn">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">
            {isEdit ? "Edit Distributor" : "Add New Distributor"}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-500">
            <MdClose size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">

          {/* Name */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Full Name *</label>
            <div className="relative">
              <MdPerson className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input ref={firstRef} type="text" placeholder="e.g. Rajesh Kumar"
                value={form.name} onChange={set("name")}
                className={`${inputClass("name", null)} pl-9`} />
            </div>
            {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
          </div>

          {/* Shop Name — live validation */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
              Shop Name <span className="text-gray-400 font-normal">(used as Login ID)</span> *
            </label>
            <div className="relative">
              <MdStorefront className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="text" placeholder="e.g. kumar_electricals"
                value={form.shopName} onChange={set("shopName")}
                className={`${inputClass("shopName", shopNameValid)} pl-9 pr-9`} />
              <ValidationIcon valid={shopNameValid} />
            </div>
            {/* Live hint */}
            {touched.shopName && !errors.shopName && (
              shopNameValid === false ? (
                <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                  <MdCancel size={12} /> Must be at least 2 chars, lowercase, numbers & underscores only
                </p>
              ) : shopNameValid === true ? (
                <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                  <MdCheckCircle size={12} /> Looks good!
                </p>
              ) : null
            )}
            {errors.shopName && <p className="mt-1 text-xs text-red-500">{errors.shopName}</p>}
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
              Password {isEdit && <span className="text-gray-400 font-normal">(leave blank to keep current)</span>}
              {!isEdit && " *"}
            </label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type={showPassword ? "text" : "password"} placeholder={isEdit ? "New password (optional)" : "Min. 6 characters"}
                value={form.password} onChange={set("password")}
                className={`${inputClass("password", null)} pl-9 pr-10`} />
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

          {/* Mobile — live validation */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">
              Mobile Number *
            </label>
            <div className="relative">
              <MdPhone className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="tel" placeholder="+91 98201 11001"
                value={form.contact} onChange={set("contact")}
                className={`${inputClass("contact", phoneResult)} pl-9 pr-9`} />
              <ValidationIcon valid={phoneResult} />
            </div>
            {/* Live hint */}
            {touched.contact && form.contact.trim() && !errors.contact && (
              phoneResult === false ? (
                <p className="mt-1 text-xs text-red-500 flex items-center gap-1">
                  <MdCancel size={12} /> Invalid — use format: +91 98201 11001 or 9820111001
                </p>
              ) : phoneResult === true ? (
                <p className="mt-1 text-xs text-green-600 flex items-center gap-1">
                  <MdCheckCircle size={12} /> Valid mobile number
                </p>
              ) : null
            )}
            {errors.contact && <p className="mt-1 text-xs text-red-500">{errors.contact}</p>}
          </div>

          {/* Area */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Assigned Area</label>
            <div className="relative">
              <MdLocationOn className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input type="text" placeholder="e.g. Mumbai Central"
                value={form.area} onChange={set("area")}
                className={`${inputClass("area", null)} pl-9`} />
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose}
              className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 transition">
              {saving ? "Saving…" : isEdit ? "Save Changes" : "Create Distributor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── DeleteConfirm ─────────────────────────────────────────────────────────────
function DeleteConfirm({ distributor, onClose, onDeleted }) {
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/users/${distributor._id}`)
      toast.success(`${distributor.name} removed`)
      onDeleted(distributor._id)
      onClose()
    } catch {
      toast.error("Failed to delete distributor")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 animate-fadeIn">
        <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
          <MdDelete size={24} className="text-red-600" />
        </div>
        <h2 className="text-base font-semibold text-gray-900 text-center mb-1">Delete Distributor?</h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          <strong>{distributor.name}</strong> will be permanently removed. This cannot be undone.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
            Cancel
          </button>
          <button onClick={handleDelete} disabled={deleting}
            className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition">
            {deleting ? "Deleting…" : "Yes, Delete"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── DeactivateConfirm ─────────────────────────────────────────────────────────
function DeactivateConfirm({ distributor, onClose, onConfirmed }) {
  const [updating, setUpdating] = useState(false)

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const handleDeactivate = async () => {
    setUpdating(true)
    try {
      await onConfirmed()
      onClose()
    } catch {
      // errors handled by executeToggle
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center animate-fadeIn"
      style={{ background: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 animate-fadeIn">
        <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center mx-auto mb-4">
          <MdOutlineBlock size={24} className="text-orange-600" />
        </div>
        <h2 className="text-base font-semibold text-gray-900 text-center mb-1">Deactivate Distributor?</h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Are you sure you want to deactivate <strong>{distributor.name}</strong>? They will not be able to log in, access their dashboard, or place orders.
        </p>
        <div className="flex gap-3">
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition">
            Cancel
          </button>
          <button onClick={handleDeactivate} disabled={updating}
            className="flex-1 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-50 transition">
            {updating ? "Deactivating…" : "Yes, Deactivate"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── OrderHistoryDrawer ─────────────────────────────────────────────────────────
function OrderHistoryDrawer({ distributor, onClose, onViewAll }) {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get(`/users/${distributor._id}/orders`)
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load orders"))
      .finally(() => setLoading(false))
  }, [distributor._id])

  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [onClose])

  const totalRevenue = orders
    .filter((o) => o.status === "Approved")
    .reduce((s, o) => s + (o.totalAmount || 0), 0)

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40"
        style={{ backdropFilter: "blur(2px)" }}
        onClick={onClose}
      />
      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white shadow-2xl flex flex-col animate-slideIn">
        {/* Header */}
        <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-100">
          <div className={`w-10 h-10 rounded-full ${avatarColor(distributor.name)} flex items-center justify-center shrink-0`}>
            <span className="text-white font-bold text-sm">{distributor.name[0]}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-gray-900 truncate">{distributor.name}</p>
            <p className="text-xs text-gray-400">{distributor.area || "No area assigned"}</p>
          </div>
          <button
            onClick={onViewAll}
            className="flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition mr-1"
            title="View all orders for this distributor"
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
              <p className="text-xs text-gray-400 mt-1">This distributor hasn't placed any orders.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o._id}
                  onClick={onViewAll}
                  className="bg-gray-50 rounded-xl p-4 border border-gray-100 cursor-pointer hover:bg-gray-100 hover:border-gray-200 active:scale-[0.99] transition"
                  title="Click to view all orders for this distributor"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">
                        ₹{o.totalAmount?.toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {new Date(o.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric", month: "short", year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${statusStyle[o.status] || "bg-gray-100 text-gray-600"}`}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                  {/* Products */}
                  {o.products?.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {o.products.map((item, i) => (
                        <span key={i} className="text-xs bg-white border border-gray-200 text-gray-600 px-2 py-0.5 rounded-full">
                          {item.name}{item.size ? ` (${item.size})` : ""} × {item.qty}
                        </span>
                      ))}
                    </div>
                  )}
                  {/* Cheque info */}
                  {o.chequeNumber && (
                    <p className="text-xs text-gray-400 mt-2">
                      Cheque #{o.chequeNumber} — {o.bankName}
                    </p>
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
export default function AdminDistributors() {
  const navigate = useNavigate()
  const [distributors, setDistributors] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState("all") // "all" | "active" | "inactive"

  // Modals
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deactivateTarget, setDeactivateTarget] = useState(null)
  const [historyTarget, setHistoryTarget] = useState(null)

  // Toggling
  const [toggling, setToggling] = useState(null)

  const fetchDistributors = () => {
    api.get("/users")
      .then((res) => setDistributors(res.data))
      .catch(() => toast.error("Failed to load distributors"))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetchDistributors() }, [])

  const handleSaved = (saved, isEdit) => {
    if (isEdit) {
      setDistributors((prev) => prev.map((d) => d._id === saved._id ? saved : d))
    } else {
      setDistributors((prev) => [saved, ...prev])
    }
  }

  const handleDeleted = (id) => {
    setDistributors((prev) => prev.filter((d) => d._id !== id))
  }

  const executeToggle = async (d) => {
    setToggling(d._id)
    try {
      const res = await api.patch(`/users/${d._id}/status`)
      setDistributors((prev) => prev.map((x) => x._id === d._id ? res.data : x))
      toast.success(res.data.isActive ? `${d.name} activated` : `${d.name} deactivated`)
    } catch {
      toast.error("Failed to update status")
    } finally {
      setToggling(null)
    }
  }

  const handleToggle = async (d) => {
    if (d.isActive) {
      setDeactivateTarget(d)
    } else {
      await executeToggle(d, true)
    }
  }

  // Filtered list
  const filtered = distributors.filter((d) => {
    const matchSearch =
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      (d.shopName || "").toLowerCase().includes(search.toLowerCase()) ||
      (d.area || "").toLowerCase().includes(search.toLowerCase()) ||
      (d.contact || "").includes(search)
    const matchStatus =
      filterStatus === "all" ? true :
        filterStatus === "active" ? d.isActive :
          !d.isActive
    return matchSearch && matchStatus
  })

  const activeCount = distributors.filter((d) => d.isActive).length
  const inactiveCount = distributors.filter((d) => !d.isActive).length

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <AdminSidebar />

      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">
          {/* Page header */}
          <div className="flex items-start justify-between mb-6 flex-wrap gap-4 pr-16">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-1">Distributors</h1>
              <p className="text-sm text-gray-500">Manage your distributor network — add, edit, deactivate, and monitor activity</p>
            </div>
            <button
              onClick={() => setShowForm(true)}
              className="flex items-center gap-2 bg-gray-900 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-gray-700 transition"
            >
              <MdAdd size={18} /> Add Distributor
            </button>
          </div>

          {/* Summary pills */}
          <div className="flex gap-3 mb-6 flex-wrap">
            {[
              { label: "All", count: distributors.length, value: "all", color: "bg-gray-900 text-white" },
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

            {/* Search */}
            <div className="relative ml-auto">
              <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search name, shop, area…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-4 py-1.5 text-xs border border-gray-200 rounded-full focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition w-56"
              />
            </div>
          </div>

          {/* Content */}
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
                {search || filterStatus !== "all" ? "No distributors match your filters" : "No distributors yet"}
              </p>
              <p className="text-xs text-gray-400 mb-4">
                {search || filterStatus !== "all" ? "Try adjusting your search or filters." : "Add your first distributor to get started."}
              </p>
              {!search && filterStatus === "all" && (
                <button
                  onClick={() => setShowForm(true)}
                  className="flex items-center gap-2 bg-gray-900 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-gray-700 transition"
                >
                  <MdAdd size={16} /> Add Distributor
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((d) => (
                <div
                  key={d._id}
                  className={`bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-4 transition ${d.isActive ? "border-gray-100" : "border-red-100 opacity-75"
                    }`}
                >
                  {/* Top row */}
                  <div className="flex items-start gap-3">
                    <div className={`w-12 h-12 rounded-full ${avatarColor(d.shopName || d.name)} flex items-center justify-center shrink-0`}>
                      <span className="text-white font-bold text-base">{(d.shopName || d.name)[0]}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-gray-900 truncate">{d.shopName}</p>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${d.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-600"
                          }`}>
                          {d.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400 truncate mt-0.5">Owner: {d.name}</p>
                    </div>
                  </div>

                  {/* Details */}
                  <div className="space-y-2">
                    {d.contact && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <MdPhone size={14} className="text-gray-400 shrink-0" />
                        <span>{d.contact}</span>
                      </div>
                    )}
                    {d.area && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <MdLocationOn size={14} className="text-gray-400 shrink-0" />
                        <span className="bg-blue-50 text-blue-600 font-medium px-2 py-0.5 rounded-full">{d.area}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <MdPerson size={14} className="shrink-0" />
                      <span>Joined {new Date(d.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1 border-t border-gray-50">
                    {/* Orders — open side drawer */}
                    <button
                      onClick={() => setHistoryTarget(d)}
                      className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-900 px-2.5 py-1.5 rounded-lg hover:bg-indigo-50 transition"
                      title="View order history"
                    >
                      <MdHistory size={15} /> Orders
                    </button>

                    {/* Edit */}
                    <button
                      onClick={() => setEditTarget(d)}
                      className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 px-2.5 py-1.5 rounded-lg hover:bg-gray-100 transition"
                      title="Edit details"
                    >
                      <MdEdit size={15} /> Edit
                    </button>

                    {/* Toggle status */}
                    <button
                      onClick={() => handleToggle(d)}
                      disabled={toggling === d._id}
                      className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition disabled:opacity-50 ${d.isActive
                        ? "text-orange-600 hover:bg-orange-50"
                        : "text-green-600 hover:bg-green-50"
                        }`}
                      title={d.isActive ? "Deactivate" : "Activate"}
                    >
                      {d.isActive ? <MdOutlineBlock size={15} /> : <MdCheck size={15} />}
                      {toggling === d._id ? "…" : d.isActive ? "Deactivate" : "Activate"}
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => setDeleteTarget(d)}
                      className="ml-auto flex items-center gap-1.5 text-xs font-medium text-red-500 hover:text-red-700 px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition"
                      title="Delete distributor"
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
          distributor={deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onDeleted={handleDeleted}
        />
      )}
      {deactivateTarget && (
        <DeactivateConfirm
          distributor={deactivateTarget}
          onClose={() => setDeactivateTarget(null)}
          onConfirmed={() => executeToggle(deactivateTarget, false)}
        />
      )}
      {historyTarget && (
        <OrderHistoryDrawer
          distributor={historyTarget}
          onClose={() => setHistoryTarget(null)}
          onViewAll={() => {
            setHistoryTarget(null)
            navigate(`/admin/distributor-orders?distributor=${historyTarget._id}&name=${encodeURIComponent(historyTarget.name)}`)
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
