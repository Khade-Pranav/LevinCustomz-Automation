import { useEffect, useState, useMemo } from "react"
import { useSearchParams, useNavigate } from "react-router-dom"
import AdminSidebar from "../../components/AdminSidebar"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  MdCheck, MdClose, MdImage, MdArrowBack,
  MdSearch, MdFilterList, MdSort, MdCalendarToday, MdReceipt,
} from "react-icons/md"

const statusStyle = {
  "Approved": "bg-green-100 text-green-700 border-green-200",
  "Pending Review": "bg-orange-100 text-orange-700 border-orange-200",
  "Pending Verification": "bg-orange-100 text-orange-700 border-orange-200",
  "Rejected": "bg-red-100 text-red-700 border-red-200",
}

const STATUS_OPTIONS = ["All", "Pending Review", "Approved", "Rejected"]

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
const SORT_OPTIONS = [
  { label: "Newest first", value: "date_desc" },
  { label: "Oldest first", value: "date_asc" },
  { label: "Amount ↑", value: "amt_asc" },
  { label: "Amount ↓", value: "amt_desc" },
]

export default function AdminDistributorOrders() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [chequeModal, setChequeModal] = useState(null)
  const [paymentDetailModal, setPaymentDetailModal] = useState(null)
  const [rejectingPayment, setRejectingPayment] = useState(null)
  const [rejectReasonPreset, setRejectReasonPreset] = useState("Invalid Receipt/Screenshot")
  const [rejectReasonCustom, setRejectReasonCustom] = useState("")
  const navigate = useNavigate()
  const [distributors, setDistributors] = useState([])
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [recordAmount, setRecordAmount] = useState("")
  const [recordNote, setRecordNote] = useState("Subsequent Payment")
  const [recordNotePreset, setRecordNotePreset] = useState("Subsequent Payment")
  const [recordMethod, setRecordMethod] = useState("Online")
  const [approvalAmount, setApprovalAmount] = useState("")
  const [approvalNote, setApprovalNote] = useState("Initial Payment upon Approval")
  const [notePreset, setNotePreset] = useState("Initial Payment upon Approval")
  const [showApproveConfirm, setShowApproveConfirm] = useState(false)
  const [editedChequeNumber, setEditedChequeNumber] = useState("")
  const [editedBankName, setEditedBankName] = useState("")
  const [editedChequeDate, setEditedChequeDate] = useState("")
  const [editedChequeAmount, setEditedChequeAmount] = useState("")
  const [pendingEdits, setPendingEdits] = useState({})

  useEffect(() => {
    if (selectedOrder) {
      setEditedChequeNumber(selectedOrder.chequeNumber || "")
      setEditedBankName(selectedOrder.bankName || "")
      setEditedChequeDate(selectedOrder.chequeDate || "")
      setEditedChequeAmount(selectedOrder.chequeAmount || "")
      setPendingEdits({})
    } else {
      setEditedChequeNumber("")
      setEditedBankName("")
      setEditedChequeDate("")
      setEditedChequeAmount("")
      setPendingEdits({})
    }
  }, [selectedOrder])

  // URL-based distributor filter
  const urlDistributorId = searchParams.get("distributor") || ""
  const urlDistributorName = searchParams.get("name") || ""

  // local filter state
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState(() => searchParams.get("status") || "All")
  const [sortBy, setSortBy] = useState("date_desc")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [amtMin, setAmtMin] = useState("")
  const [amtMax, setAmtMax] = useState("")
  const [showFilter, setShowFilter] = useState(false)
  const [filterPaymentStatus, setFilterPaymentStatus] = useState("All")
  const [filterPendingVerification, setFilterPendingVerification] = useState("All")

  useEffect(() => {
    const urlStatus = searchParams.get("status") || "All"
    setStatus(urlStatus)
  }, [searchParams])

  function fetchDistributorOrders() {
    setLoading(true)
    api.get("/orders")
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load distributor orders"))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchDistributorOrders()

    // Fetch distributors for dropdown
    api.get("/users")
      .then((res) => setDistributors(res.data))
      .catch(() => { })
  }, [])


  const clearUrlFilter = () => {
    const newParams = new URLSearchParams(searchParams)
    newParams.delete("distributor")
    newParams.delete("name")
    setSearchParams(newParams)
  }

  // filtered list
  const displayedDistributors = useMemo(() => {
    let list = [...orders]

    if (urlDistributorId) {
      list = list.filter(
        (o) => o.distributorId?._id === urlDistributorId || o.distributorId === urlDistributorId
      )
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase().replace(/^#/, "")
      list = list.filter((o) =>
        (o.distributorId?.name || "").toLowerCase().includes(q) ||
        o._id.toLowerCase().includes(q) ||
        (o.chequeNumber || "").toLowerCase().includes(q) ||
        (o.bankName || "").toLowerCase().includes(q)
      )
    }

    if (status !== "All") {
      list = list.filter((o) => {
        const currentStatus = o.orderStatus || o.status;
        if (status === "Pending Review" && (currentStatus === "Pending" || currentStatus === "Pending Review" || currentStatus === "Pending Verification")) return true;
        return currentStatus === status;
      });
    }

    if (filterPaymentStatus !== "All") {
      list = list.filter((o) => o.paymentStatus === filterPaymentStatus);
    }

    if (filterPendingVerification !== "All") {
      if (filterPendingVerification === "Yes") {
        list = list.filter((o) => o.pendingPayments && o.pendingPayments.length > 0);
      } else if (filterPendingVerification === "No") {
        list = list.filter((o) => !o.pendingPayments || o.pendingPayments.length === 0);
      }
    }

    if (dateFrom) {
      const fromTime = new Date(dateFrom).setHours(0, 0, 0, 0)
      list = list.filter((o) => new Date(o.createdAt).getTime() >= fromTime)
    }
    if (dateTo) {
      const toTime = new Date(dateTo).setHours(23, 59, 59, 999)
      list = list.filter((o) => new Date(o.createdAt).getTime() <= toTime)
    }

    if (amtMin !== "") list = list.filter((o) => Number(o.totalAmount || 0) >= Number(amtMin))
    if (amtMax !== "") list = list.filter((o) => Number(o.totalAmount || 0) <= Number(amtMax))

    list.sort((a, b) => {
      const aPending = (a.orderStatus || a.status) === "Pending" || (a.orderStatus || a.status) === "Pending Review" || (a.orderStatus || a.status) === "Pending Verification";
      const bPending = (b.orderStatus || b.status) === "Pending" || (b.orderStatus || b.status) === "Pending Review" || (b.orderStatus || b.status) === "Pending Verification";
      if (aPending && !bPending) return -1;
      if (!aPending && bPending) return 1;

      if (sortBy === "date_desc") {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeB - timeA;
      }
      if (sortBy === "date_asc") {
        const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return timeA - timeB;
      }
      if (sortBy === "amt_asc") return Number(a.totalAmount || 0) - Number(b.totalAmount || 0)
      if (sortBy === "amt_desc") return Number(b.totalAmount || 0) - Number(a.totalAmount || 0)
      return 0
    })
    return list
  }, [orders, urlDistributorId, search, status, sortBy, dateFrom, dateTo, amtMin, amtMax, filterPaymentStatus, filterPendingVerification])

  // Reset page when filter/search/sort parameters change
  useEffect(() => {
    setCurrentPage(1)
  }, [search, status, sortBy, dateFrom, dateTo, amtMin, amtMax, urlDistributorId, filterPaymentStatus, filterPendingVerification])

  const itemsPerPage = 10
  const totalPages = Math.ceil(displayedDistributors.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedOrders = useMemo(() => {
    return displayedDistributors.slice(startIndex, startIndex + itemsPerPage)
  }, [displayedDistributors, startIndex])

  // active chips
  const chips = []
  if (urlDistributorName && urlDistributorId) chips.push({ key: "dist", label: `Distributor: ${urlDistributorName}`, clear: clearUrlFilter })
  if (status !== "All") {
    chips.push({
      key: "status",
      label: `Status: ${status}`,
      clear: () => {
        setStatus("All")
        const newParams = new URLSearchParams(searchParams)
        newParams.delete("status")
        setSearchParams(newParams)
      }
    })
  }
  if (dateFrom) chips.push({ key: "from", label: `From: ${dateFrom}`, clear: () => setDateFrom("") })
  if (dateTo) chips.push({ key: "to", label: `To: ${dateTo}`, clear: () => setDateTo("") })
  if (amtMin !== "") chips.push({ key: "amin", label: `Min ₹${amtMin}`, clear: () => setAmtMin("") })
  if (amtMax !== "") chips.push({ key: "amax", label: `Max ₹${amtMax}`, clear: () => setAmtMax("") })
  if (filterPaymentStatus !== "All") {
    chips.push({ key: "payStatus", label: `Payment: ${filterPaymentStatus}`, clear: () => setFilterPaymentStatus("All") })
  }
  if (filterPendingVerification !== "All") {
    chips.push({
      key: "pendingVerify",
      label: filterPendingVerification === "Yes" ? "Has Unverified Payments" : "No Unverified Payments",
      clear: () => setFilterPendingVerification("All")
    })
  }

  const resetAll = () => {
    setSearch(""); setStatus("All")
    setSortBy("date_desc")
    setDateFrom(""); setDateTo(""); setAmtMin(""); setAmtMax("")
    setFilterPaymentStatus("All")
    setFilterPendingVerification("All")
    clearUrlFilter()
  }

  const handleApproveOrder = async (id) => {
    const val = Number(approvalAmount) || 0;
    if (val < 0) {
      toast.error("Received amount cannot be negative");
      return;
    }
    if (selectedOrder && val > selectedOrder.totalAmount) {
      toast.error(`Received amount cannot exceed the order total of ₹${selectedOrder.totalAmount.toLocaleString()}`);
      return;
    }
    try {
      const res = await api.put(`/orders/${id}/status`, {
        status: "Approved",
        receivedAmount: val,
        note: approvalNote || "Initial Payment upon Approval",
        chequeNumber: editedChequeNumber,
        bankName: editedBankName,
        chequeDate: editedChequeDate,
        chequeAmount: Number(editedChequeAmount) || 0,
      })
      toast.success("Order Approved & Verified")
      setOrders((prev) => prev.map((o) => o._id === id ? res.data : o))
      setSelectedOrder(res.data)
      setShowApproveConfirm(false)
      setApprovalAmount("")
      setApprovalNote("Initial Payment upon Approval")
      setNotePreset("Initial Payment upon Approval")
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to approve order")
    }
  }

  const handleRejectOrder = async (id) => {
    try {
      const res = await api.put(`/orders/${id}/status`, { status: "Rejected" })
      toast.success("Order Rejected")
      setOrders((prev) => prev.map((o) => o._id === id ? res.data : o))
      setSelectedOrder(res.data)
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to reject order")
    }
  }

  const handleRecordPayment = async (id) => {
    const val = Number(recordAmount);
    if (!recordAmount || isNaN(val) || val <= 0) {
      toast.error("Please enter a valid payment amount greater than zero")
      return
    }
    if (selectedOrder && val > selectedOrder.dueAmount) {
      toast.error(`Payment amount cannot exceed the outstanding due amount of ₹${selectedOrder.dueAmount.toLocaleString()}`)
      return
    }
    try {
      const res = await api.post(`/orders/${id}/payments`, {
        amount: val,
        note: recordNote || "Subsequent Payment",
        method: recordMethod,
      })
      toast.success("Payment recorded successfully")
      setOrders((prev) => prev.map((o) => o._id === id ? res.data : o))
      setSelectedOrder(res.data)
      setRecordAmount("")
      setRecordNote("Subsequent Payment")
      setRecordNotePreset("Subsequent Payment")
      setRecordMethod("Online")
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to record payment")
    }
  }

  const handleVerifyPayment = async (orderId, paymentId, action, reason, chequeNumber, bankName, chequeDate, amount) => {
    try {
      const res = await api.post(`/orders/${orderId}/verify-payment`, {
        paymentId,
        action,
        reason,
        chequeNumber,
        bankName,
        chequeDate,
        amount,
      })
      toast.success(`Payment ${action === "Approve" ? "approved & logged" : "rejected"} successfully`)
      setOrders((prev) => prev.map((o) => o._id === orderId ? res.data : o))
      setSelectedOrder(res.data)
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to verify payment")
    }
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden font-sans">
      <AdminSidebar />
      <main className="flex-1 overflow-y-auto flex flex-col">
        <div className="flex-1 p-8">

          {/* ── Header ── */}
          <div className="flex items-start gap-3 mb-6">
            {urlDistributorId && (
              <button
                onClick={() => navigate("/admin/distributors")}
                className="mt-1 p-1.5 rounded-lg hover:bg-gray-200 text-gray-500 hover:text-gray-800 transition"
                title="Back to Distributors"
              >
                <MdArrowBack size={18} />
              </button>
            )}
            <div className="flex-1">
              <h1 className="text-2xl font-black text-gray-900 font-sans tracking-tight">Distributor Orders</h1>
              <p className="text-xs text-gray-500 mt-1">Review, approve, or reject business distributor orders</p>
            </div>
          </div>

          <div className="space-y-4 animate-fadeIn">
            {/* Search + Filter bar */}
            <div className="flex flex-wrap gap-3 items-center">
              {/* Search */}
              <div className="relative flex-1 min-w-56">
                <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search distributor, order ID, cheque…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition bg-white shadow-sm font-medium"
                />
                {search && (
                  <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    <MdClose size={14} />
                  </button>
                )}
              </div>

              {/* Status pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {STATUS_OPTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setStatus(s)
                      const newParams = new URLSearchParams(searchParams)
                      if (s === "All") {
                        newParams.delete("status")
                      } else {
                        newParams.set("status", s)
                      }
                      setSearchParams(newParams)
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${status === s
                        ? s === "Approved" ? "bg-green-600 text-white border-transparent"
                          : s === "Rejected" ? "bg-red-500 text-white border-transparent"
                            : s === "Pending Review" || s === "Pending Verification" ? "bg-orange-500 text-white border-transparent"
                              : "bg-gray-900 text-white border-transparent"
                        : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
                      }`}
                  >
                    {s === "Pending Review" || s === "Pending Verification" ? "Pending" : s}
                  </button>
                ))}
              </div>

              {/* Sort */}
              <div className="relative">
                <MdSort className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-950 transition bg-white text-gray-700 appearance-none cursor-pointer font-bold"
                >
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              {/* Advanced filter toggle */}
              <button
                onClick={() => setShowFilter(!showFilter)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${showFilter ? "bg-gray-900 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
                  }`}
              >
                <MdFilterList size={15} /> Filters {showFilter ? "▲" : "▼"}
              </button>
            </div>

            {/* Advanced filter panel */}
            {showFilter && (
              <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-4 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 shadow-sm">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5"><MdCalendarToday className="inline mr-1" size={12} />Date From</label>
                  <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5"><MdCalendarToday className="inline mr-1" size={12} />Date To</label>
                  <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">Min Amount (₹)</label>
                  <input type="number" min="0" placeholder="e.g. 500" value={amtMin} onChange={(e) => setAmtMin(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">Max Amount (₹)</label>
                  <input type="number" min="0" placeholder="e.g. 50000" value={amtMax} onChange={(e) => setAmtMax(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">Distributor</label>
                  <select
                    value={urlDistributorId}
                    onChange={(e) => {
                      const id = e.target.value
                      const newParams = new URLSearchParams(searchParams)
                      if (!id) {
                        newParams.delete("distributor")
                        newParams.delete("name")
                      } else {
                        const distObj = distributors.find((d) => d._id === id)
                        newParams.set("distributor", id)
                        newParams.set("name", distObj?.name || "")
                      }
                      setSearchParams(newParams)
                    }}
                    className="w-full border border-gray-200 rounded-lg px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
                  >
                    <option value="">All Distributors</option>
                    {distributors.map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.name} {d.area ? `(${d.area})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">Payment Status</label>
                  <select
                    value={filterPaymentStatus}
                    onChange={(e) => setFilterPaymentStatus(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white font-semibold text-gray-750 cursor-pointer"
                  >
                    <option value="All">All Payments</option>
                    <option value="Pending Payment">Pending Payment</option>
                    <option value="Partially Paid">Partially Paid</option>
                    <option value="Fully Paid">Fully Paid</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1.5">Unverified Payments</label>
                  <select
                    value={filterPendingVerification}
                    onChange={(e) => setFilterPendingVerification(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3.5 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white font-semibold text-gray-750 cursor-pointer"
                  >
                    <option value="All">All Verification States</option>
                    <option value="Yes">Has Unverified Payments</option>
                    <option value="No">No Unverified Payments</option>
                  </select>
                </div>
              </div>
            )}

            {/* Active filter chips */}
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-4 items-center">
                <span className="text-xs text-gray-400 font-medium">Active filters:</span>
                {chips.map((c) => (
                  <span key={c.key} className="flex items-center gap-1 bg-indigo-50 text-indigo-700 text-xs font-semibold px-3 py-1 rounded-full border border-indigo-200">
                    {c.label}
                    <button onClick={c.clear} className="ml-1 hover:text-indigo-900"><MdClose size={11} /></button>
                  </span>
                ))}
                <button onClick={resetAll} className="text-xs text-gray-400 hover:text-red-500 transition underline ml-1">Clear all</button>
              </div>
            )}

            {/* Results count */}
            <p className="text-xs text-gray-400 mb-3">{displayedDistributors.length} order{displayedDistributors.length !== 1 ? "s" : ""} found</p>

            {/* Table */}
            {loading ? (
              <p className="text-sm text-gray-400">Loading...</p>
            ) : displayedDistributors.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="w-14 h-14 rounded-full bg-gray-150 flex items-center justify-center mb-3">
                  <MdReceipt size={26} className="text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-500">No orders match your filters</p>
                <button onClick={resetAll} className="mt-3 text-xs text-indigo-600 hover:underline">Clear filters</button>
              </div>
            ) : (
              <>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-400 border-b border-gray-100 bg-gray-50">
                        <th className="px-5 py-3 font-medium text-xs">Order ID</th>
                        <th className="px-5 py-3 font-medium text-xs">Distributor Name</th>
                        <th className="px-5 py-3 font-medium text-xs">Total Amount</th>
                        <th className="px-5 py-3 font-medium text-xs">Order Status</th>
                        <th className="px-5 py-3 font-medium text-xs">Payment Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedOrders.map((o) => {
                        const curStatus = o.orderStatus || o.status;
                        const displayStatus = curStatus === "Pending Verification" || curStatus === "Pending Review" ? "Pending Review" : curStatus;
                        const hasPending = o.pendingPayments && o.pendingPayments.length > 0;

                        let rowBgClass = "hover:bg-gray-50";
                        if (hasPending) {
                          rowBgClass = "bg-amber-50 hover:bg-amber-100 border-amber-200";
                        } else if (curStatus === "Approved") {
                          rowBgClass = "bg-emerald-50/20 hover:bg-emerald-50/50";
                        } else if (curStatus === "Pending" || curStatus === "Pending Review" || curStatus === "Pending Verification") {
                          rowBgClass = "bg-orange-50/35 hover:bg-orange-100/50";
                        } else if (curStatus === "Rejected") {
                          rowBgClass = "bg-rose-50/20 hover:bg-rose-50/50";
                        }

                        return (
                          <tr
                            key={o._id}
                            onClick={() => {
                              setSelectedOrder(o);
                              setShowApproveConfirm(false);
                            }}
                            className={`border-b border-gray-50 last:border-0 transition text-xs cursor-pointer animate-fadeIn ${rowBgClass}`}
                          >
                            <td className="px-5 py-3 font-semibold text-indigo-600">#{o._id.slice(-6).toUpperCase()}</td>
                            <td className="px-5 py-3 font-medium text-gray-900">{o.distributorId?.name || "—"}</td>
                            <td className="px-5 py-3 text-gray-900 font-bold">₹{o.totalAmount?.toLocaleString()}</td>
                            <td className="px-5 py-3">
                              <span className={`text-[10px] font-bold px-3 py-1 rounded-full border whitespace-nowrap ${statusStyle[curStatus] || "bg-gray-100 text-gray-600"}`}>
                                {displayStatus}
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              {getPaymentBadge(o.paymentStatus, o.dueAmount)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Google-style pagination */}
                {totalPages > 1 && (
                  <div className="flex flex-col items-center justify-center gap-2 mt-6 pb-2 animate-fadeIn">
                    <div className="flex items-center gap-1 bg-white px-3.5 py-1.5 rounded-xl border border-gray-100 shadow-sm">
                      <button
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-gray-500 hover:text-gray-950 hover:bg-gray-50 transition disabled:opacity-30 disabled:hover:text-gray-500 disabled:hover:bg-transparent"
                      >
                        ⟨ Previous
                      </button>

                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter((page) => page >= currentPage - 2 && page <= currentPage + 2)
                        .map((page) => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-7 h-7 rounded-lg text-xs font-black transition ${currentPage === page
                                ? "bg-gray-900 text-white shadow-sm"
                                : "text-gray-500 hover:text-gray-950 hover:bg-gray-50"
                              }`}
                          >
                            {page}
                          </button>
                        ))}

                      <button
                        disabled={currentPage === totalPages}
                        onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold text-gray-500 hover:text-gray-950 hover:bg-gray-50 transition disabled:opacity-30 disabled:hover:text-gray-500 disabled:hover:bg-transparent"
                      >
                        Next ⟩
                      </button>
                    </div>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                      Showing {startIndex + 1}–{Math.min(startIndex + itemsPerPage, displayedDistributors.length)} of {displayedDistributors.length} orders
                    </p>
                  </div>
                )}
              </>)}
          </div>

        </div>

        {/* Footer */}
        <footer className="border-t border-gray-100 bg-white px-8 py-4 shrink-0 shadow-inner">
          <div className="flex items-center justify-between">
            <p className="text-xs text-gray-400 font-bold">
              © {new Date().getFullYear()} <span className="text-gray-600">Levin Customz</span>. All rights reserved.
            </p>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-300">Admin Portal</span>
          </div>
        </footer>
      </main>

      {/* Order Details Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 bg-black/50 z-40 flex justify-end transition-opacity duration-300 animate-fadeIn"
          onClick={() => {
            setSelectedOrder(null);
            setShowApproveConfirm(false);
          }}
        >
          <div
            className="bg-white w-full max-w-lg h-full shadow-2xl flex flex-col p-6 overflow-y-auto animate-slideLeft"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Order Details
                </h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  ID: #{selectedOrder._id.slice(-6).toUpperCase()} · {new Date(selectedOrder.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "numeric" })}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedOrder(null);
                  setShowApproveConfirm(false);
                }}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-400 hover:text-gray-600"
              >
                <MdClose size={20} />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 space-y-6">

              {/* Distributor Info */}
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Distributor Information</h3>
                <p className="text-sm font-bold text-gray-800">{selectedOrder.distributorId?.name || "—"}</p>
                {selectedOrder.distributorId?.shopName && (
                  <p className="text-xs text-gray-500 mt-0.5">Shop: {selectedOrder.distributorId.shopName}</p>
                )}
                {selectedOrder.distributorId?.area && (
                  <p className="text-xs text-gray-500">Area: {selectedOrder.distributorId.area}</p>
                )}
              </div>

              {/* Products List */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">Products Ordered</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedOrder.products?.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-white border border-gray-100 rounded-lg p-2.5 shadow-sm text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {item.images?.[0] || item.image ? (
                          <img src={item.images?.[0] || item.image} alt={item.name} className="w-10 h-10 object-cover rounded bg-gray-50 border border-gray-100 shrink-0" />
                        ) : (
                          <div className="w-10 h-10 bg-gray-50 border border-gray-100 rounded flex items-center justify-center text-[10px] text-gray-400 shrink-0">No Img</div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-800 truncate">{item.name}</p>
                          <p className="text-[10px] text-gray-400">
                            {item.size ? `Size: ${item.size} · ` : ""}Qty: {item.qty}
                          </p>
                        </div>
                      </div>
                      <div className="text-right ml-2 shrink-0">
                        <p className="font-semibold text-gray-800">₹{(item.qty * (item.distributorPrice || item.price || 0)).toLocaleString()}</p>
                        <p className="text-[10px] text-gray-400">₹{(item.distributorPrice || item.price || 0).toLocaleString()} each</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Payment Method Details (Only shown for unapproved/pending orders for admin verification) */}
              {(selectedOrder.orderStatus || selectedOrder.status) !== "Approved" && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Payment Method</h3>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${selectedOrder.paymentMode === "online"
                        ? "bg-blue-50 text-blue-700 border-blue-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                      }`}>
                      {selectedOrder.paymentMode === "online" ? "📱 Online QR" : "🏦 Cheque"}
                    </span>
                  </div>
                  {selectedOrder.paymentMode === "check" ? (
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="block text-gray-400 font-bold mb-1">Cheque Number (Extracted)</label>
                        <input
                          type="text"
                          value={editedChequeNumber}
                          onChange={(e) => setEditedChequeNumber(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                          placeholder="6-digit number"
                        />
                      </div>
                      <div>
                        <label className="block text-gray-400 font-bold mb-1">Bank Name (Extracted)</label>
                        <input
                          type="text"
                          value={editedBankName}
                          onChange={(e) => setEditedBankName(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                          placeholder="Bank name"
                        />
                      </div>
                      <div>
                        <label className="block text-gray-400 font-bold mb-1">Cheque Date (Extracted)</label>
                        <input
                          type="text"
                          value={editedChequeDate}
                          onChange={(e) => setEditedChequeDate(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                          placeholder="YYYY-MM-DD"
                        />
                      </div>
                      <div>
                        <label className="block text-gray-400 font-bold mb-1">Cheque Amount (Extracted)</label>
                        <input
                          type="number"
                          value={editedChequeAmount}
                          onChange={(e) => setEditedChequeAmount(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-2 py-1 text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold"
                          placeholder="Cheque amount"
                        />
                      </div>
                      {selectedOrder.chequeImage && (
                        <div className="col-span-2 mt-2 pt-2 border-t border-gray-150">
                          <button
                            type="button"
                            onClick={() => setChequeModal(selectedOrder.chequeImage)}
                            className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-bold transition cursor-pointer"
                          >
                            <MdImage size={15} /> View Cheque Image
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs space-y-2">
                      <p className="text-gray-500">Distributor paid directly via online QR transfer.</p>
                      {selectedOrder.chequeImage && (
                        <div className="pt-2 border-t border-gray-150">
                          <button
                            type="button"
                            onClick={() => setChequeModal(selectedOrder.chequeImage)}
                            className="flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-bold transition cursor-pointer"
                          >
                            <MdImage size={15} /> View Payment Receipt
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Payment History Timeline */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">Payment History</h3>
                {selectedOrder.paymentHistory && selectedOrder.paymentHistory.length > 0 ? (
                  <div className="relative border-l border-indigo-100 ml-2.5 pl-4 space-y-4 py-1 text-xs">
                    {selectedOrder.paymentHistory.map((pmt, i) => (
                      <div
                        key={i}
                        className="relative cursor-pointer group"
                        onClick={() => setPaymentDetailModal({ ...pmt, isFirst: i === 0 })}
                      >
                        <div className={`absolute -left-[21.5px] top-2.5 w-2.5 h-2.5 rounded-full border-2 border-white shadow-sm group-hover:scale-125 transition-transform ${
                          pmt.status === "Rejected" ? "bg-red-500" : "bg-indigo-500"
                        }`} />
                        <div className={`transition-all duration-200 rounded-xl p-2.5 ${
                          pmt.status === "Rejected"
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
                              <span className={`inline-block font-bold text-[9px] px-1.5 py-0.5 rounded border ${
                                pmt.status === "Rejected"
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
                            <p className={`text-[10px] mt-0.5 italic ${pmt.status === "Rejected" ? "text-red-600/90 font-medium" : "text-gray-505"}`}>
                              "{pmt.note}"
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="bg-gray-50 rounded-lg p-3 text-center text-xs text-gray-400 border border-dashed border-gray-200">
                    No payments recorded yet.
                  </div>
                )}
              </div>

              {/* Pending Verification Payments */}
              {selectedOrder.pendingPayments && selectedOrder.pendingPayments.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3 shadow-xs animate-fadeIn">
                  <h4 className="text-xs font-bold text-orange-800 flex items-center gap-1 uppercase tracking-wider">
                    ⚠️ Pending Verification Payments
                  </h4>
                  <div className="space-y-3">
                    {selectedOrder.pendingPayments.map((pmt) => (
                      <div key={pmt._id} className="bg-white border border-orange-100 rounded-lg p-3 space-y-2 text-xs shadow-xs">
                        <div className="flex justify-between items-center">
                          <p className="font-bold text-gray-800">
                            Amount: ₹{pmt.amount?.toLocaleString()}
                            <span className="inline-block font-bold text-[9px] px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-700 ml-2">
                              {pmt.method}
                            </span>
                          </p>
                          <p className="text-[10px] text-gray-400 font-medium">
                            {new Date(pmt.date).toLocaleDateString("en-IN")}
                          </p>
                        </div>
                        {pmt.method === "Cheque" && (
                          <div className="grid grid-cols-2 gap-2.5 text-[11px] text-gray-655 bg-gray-50 p-3 rounded-lg border border-gray-150 space-y-1">
                            <div className="col-span-2 font-bold text-gray-550 border-b pb-1">
                              Verify & Edit Cheque Details:
                            </div>
                            <div>
                              <label className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">Cheque Number</label>
                              <input
                                type="text"
                                value={pendingEdits[pmt._id]?.chequeNumber ?? (pmt.chequeNumber || "")}
                                onChange={(e) => setPendingEdits(prev => ({
                                  ...prev,
                                  [pmt._id]: {
                                    ...prev[pmt._id],
                                    chequeNumber: e.target.value
                                  }
                                }))}
                                className="w-full border border-gray-250 bg-white rounded px-2 py-0.5 text-xs text-gray-800 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">Bank Name</label>
                              <input
                                type="text"
                                value={pendingEdits[pmt._id]?.bankName ?? (pmt.bankName || "")}
                                onChange={(e) => setPendingEdits(prev => ({
                                  ...prev,
                                  [pmt._id]: {
                                    ...prev[pmt._id],
                                    bankName: e.target.value
                                  }
                                }))}
                                className="w-full border border-gray-250 bg-white rounded px-2 py-0.5 text-xs text-gray-800 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">Cheque Date</label>
                              <input
                                type="text"
                                value={pendingEdits[pmt._id]?.chequeDate ?? (pmt.chequeDate || "")}
                                onChange={(e) => setPendingEdits(prev => ({
                                  ...prev,
                                  [pmt._id]: {
                                    ...prev[pmt._id],
                                    chequeDate: e.target.value
                                  }
                                }))}
                                className="w-full border border-gray-250 bg-white rounded px-2 py-0.5 text-xs text-gray-800 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                placeholder="YYYY-MM-DD"
                              />
                            </div>
                            <div>
                              <label className="block text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-0.5">Amount (₹)</label>
                              <input
                                type="number"
                                value={pendingEdits[pmt._id]?.amount ?? (pmt.amount || "")}
                                onChange={(e) => setPendingEdits(prev => ({
                                  ...prev,
                                  [pmt._id]: {
                                    ...prev[pmt._id],
                                    amount: e.target.value
                                  }
                                }))}
                                className="w-full border border-gray-250 bg-white rounded px-2 py-0.5 text-xs text-gray-800 font-bold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          </div>
                        )}
                        {pmt.chequeImage && (
                          <div className="pt-1 mt-1 text-left">
                            <button
                              type="button"
                              onClick={() => setChequeModal(pmt.chequeImage)}
                              className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                            >
                              View Submitted {pmt.method === "Cheque" ? "Cheque Image" : "Payment Receipt"}
                            </button>
                          </div>
                        )}
                        <div className="flex gap-2 pt-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const edit = pendingEdits[pmt._id] || {};
                              handleVerifyPayment(
                                selectedOrder._id,
                                pmt._id,
                                "Approve",
                                "",
                                edit.chequeNumber !== undefined ? edit.chequeNumber : pmt.chequeNumber,
                                edit.bankName !== undefined ? edit.bankName : pmt.bankName,
                                edit.chequeDate !== undefined ? edit.chequeDate : pmt.chequeDate,
                                edit.amount !== undefined ? Number(edit.amount) : pmt.amount
                              );
                            }}
                            className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-1.5 rounded-lg text-[10px] transition cursor-pointer text-center shadow-xs"
                          >
                            Verify & Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectingPayment({ orderId: selectedOrder._id, paymentId: pmt._id })}
                            className="flex-1 border border-red-200 bg-white hover:bg-red-50 text-red-650 font-bold py-1.5 rounded-lg text-[10px] transition cursor-pointer text-center shadow-xs"
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action: Record Subsequent Payment */}
              {(selectedOrder.orderStatus || selectedOrder.status) === "Approved" && selectedOrder.paymentStatus !== "Fully Paid" && (
                <div className="bg-white rounded-xl border border-gray-250 p-4 space-y-3 shadow-xs">
                  <h4 className="text-xs font-bold text-gray-700">Record Additional Payment</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <input
                      type="number"
                      placeholder="Amount (₹)"
                      value={recordAmount}
                      onChange={(e) => setRecordAmount(e.target.value)}
                      className="border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                    />
                    <select
                      value={recordMethod}
                      onChange={(e) => setRecordMethod(e.target.value)}
                      className="border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-900 transition bg-white"
                    >
                      <option value="Online">Online</option>
                      <option value="Cheque">Cheque</option>
                      <option value="Cash">Cash</option>
                    </select>
                    <div className="col-span-2 space-y-1.5">
                      <select
                        value={recordNotePreset}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRecordNotePreset(val);
                          if (val !== "Custom") {
                            setRecordNote(val);
                          } else {
                            setRecordNote("");
                          }
                        }}
                        className="w-full border border-gray-250 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-900 transition bg-white text-gray-800 text-xs font-semibold"
                      >
                        <option value="Subsequent Payment">Subsequent Payment</option>
                        <option value="Part Payment">Part Payment</option>
                        <option value="Cheque Cleared">Cheque Cleared</option>
                        <option value="UPI Confirmed">UPI Confirmed</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash Settlement">Cash Settlement</option>
                        <option value="Final Balance Settlement">Final Balance Settlement</option>
                        <option value="Custom">Custom Note...</option>
                      </select>
                      {recordNotePreset === "Custom" && (
                        <input
                          type="text"
                          placeholder="Enter custom payment note..."
                          value={recordNote}
                          onChange={(e) => setRecordNote(e.target.value)}
                          className="w-full border border-gray-250 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-gray-900 transition text-xs font-semibold text-gray-800"
                        />
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRecordPayment(selectedOrder._id)}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold py-2 rounded-lg transition shadow-xs cursor-pointer"
                  >
                    Log Payment
                  </button>
                </div>
              )}

              {/* Action: Approve / Reject Controls */}
              {((selectedOrder.orderStatus || selectedOrder.status) === "Pending Review" || (selectedOrder.orderStatus || selectedOrder.status) === "Pending Verification") && (
                <div className="border-t border-gray-100 pt-4 space-y-3">
                  {!showApproveConfirm ? (
                    <div className="flex gap-3 text-xs">
                      <button
                        onClick={() => setShowApproveConfirm(true)}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white font-bold py-2.5 rounded-xl transition shadow-sm cursor-pointer"
                      >
                        <MdCheck size={16} /> Approve Order
                      </button>
                      <button
                        onClick={() => handleRejectOrder(selectedOrder._id)}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-700 text-white font-bold py-2.5 rounded-xl transition shadow-sm cursor-pointer"
                      >
                        <MdClose size={16} /> Reject Order
                      </button>
                    </div>
                  ) : (
                    <div className="bg-gray-50 border border-gray-205 rounded-xl p-4 space-y-3 animate-fadeIn">
                      <h4 className="text-xs font-bold text-gray-700">Approve Order</h4>
                      <p className="text-[11px] text-gray-400">Specify payment received initially at approval time.</p>
                      <div className="space-y-2 text-xs">
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Received Amount (₹)</label>
                          <input
                            type="number"
                            placeholder="e.g. 5000 (0 if unpaid)"
                            value={approvalAmount}
                            onChange={(e) => setApprovalAmount(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-gray-500 uppercase tracking-wider mb-1">Payment Note</label>
                          <select
                            value={notePreset}
                            onChange={(e) => {
                              const val = e.target.value;
                              setNotePreset(val);
                              if (val !== "Custom") {
                                setApprovalNote(val);
                              } else {
                                setApprovalNote("");
                              }
                            }}
                            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition font-medium text-xs text-gray-800"
                          >
                            <option value="Initial Payment upon Approval">Initial Payment upon Approval</option>
                            <option value="Payment Verified">Payment Verified</option>
                            <option value="Full Payment Received">Full Payment Received</option>
                            <option value="Partially Paid">Partially Paid</option>
                            <option value="Cheque Cleared">Cheque Cleared</option>
                            <option value="Cash Advance">Cash Advance</option>
                            <option value="UPI Confirmed">UPI Confirmed</option>
                            <option value="No Payment Received (Unpaid)">No Payment Received (Unpaid)</option>
                            <option value="Custom">Custom Note...</option>
                          </select>
                          {notePreset === "Custom" && (
                            <div className="mt-2 animate-fadeIn">
                              <input
                                type="text"
                                placeholder="Enter custom payment note..."
                                value={approvalNote}
                                onChange={(e) => setApprovalNote(e.target.value)}
                                className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-gray-900 transition text-xs font-semibold"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2.5 text-xs pt-1">
                        <button
                          type="button"
                          onClick={() => handleApproveOrder(selectedOrder._id)}
                          className="flex-1 bg-green-600 hover:bg-green-700 text-white font-bold py-2 rounded-lg transition cursor-pointer"
                        >
                          Confirm & Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowApproveConfirm(false);
                            setApprovalAmount("");
                            setApprovalNote("Initial Payment upon Approval");
                            setNotePreset("Initial Payment upon Approval");
                          }}
                          className="flex-1 border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 font-semibold py-2 rounded-lg transition cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Cheque Image Modal */}
      {chequeModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={() => setChequeModal(null)}
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-gray-900">Cheque Image</p>
              <button onClick={() => setChequeModal(null)} className="p-1.5 rounded-lg hover:bg-gray-100 transition">
                <MdClose size={18} />
              </button>
            </div>
            <img src={chequeModal} alt="Cheque" className="w-full rounded-xl object-contain max-h-96" />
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
                className="p-1.5 rounded-lg hover:bg-gray-150 transition text-gray-400 hover:text-gray-750"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Info Body */}
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs bg-gray-50/70 border border-gray-100 rounded-xl p-3.5">
                <div>
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Amount Paid</p>
                  <p className="text-sm font-extrabold text-gray-950 mt-0.5">
                    ₹{paymentDetailModal.amount?.toLocaleString("en-IN")}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Payment Method</p>
                  <span className={`inline-block font-extrabold text-[9px] px-2 py-0.5 rounded-full border mt-1 ${
                    paymentDetailModal.status === "Rejected" ? "bg-red-50 text-red-700 border-red-200" :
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
                  <div className={`col-span-2 border-t pt-2.5 mt-0.5 ${
                    paymentDetailModal.status === "Rejected" ? "border-red-100 bg-red-50/35 p-2 rounded-lg" : "border-gray-100"
                  }`}>
                    <p className={`font-semibold uppercase tracking-wider text-[10px] ${
                      paymentDetailModal.status === "Rejected" ? "text-red-500" : "text-gray-400"
                    }`}>
                      {paymentDetailModal.status === "Rejected" ? "Rejection Reason" : "Note / Memo"}
                    </p>
                    <p className={`mt-0.5 italic text-[11px] leading-relaxed ${
                      paymentDetailModal.status === "Rejected" ? "font-bold text-red-700" : "font-medium text-gray-800"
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
                      {paymentDetailModal.chequeNumber || selectedOrder.chequeNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Bank Name</p>
                    <p className="font-bold text-gray-800 mt-0.5">
                      {paymentDetailModal.bankName || selectedOrder.bankName || "—"}
                    </p>
                  </div>
                </div>
              )}

              {/* Image attachment */}
              {paymentDetailModal.method !== "Cash" && (paymentDetailModal.chequeImage || (paymentDetailModal.isFirst && selectedOrder.chequeImage)) ? (
                <div className="space-y-2">
                  <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">
                    {paymentDetailModal.method === "Cheque" ? "Cheque Leaf Attachment" : "Online QR Payment Receipt"}
                  </p>
                  <div className="border border-gray-100 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center p-1.5 shadow-inner">
                    <img
                      src={paymentDetailModal.chequeImage || selectedOrder.chequeImage}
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
      {/* Rejection Reason Selection Modal */}
      {rejectingPayment && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => {
            setRejectingPayment(null);
            setRejectReasonPreset("Invalid Receipt/Screenshot");
            setRejectReasonCustom("");
          }}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden animate-scaleUp"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-red-50/20">
              <h3 className="text-sm font-bold text-red-800 uppercase tracking-wider flex items-center gap-1.5">
                <span>⚠️</span> Reject Payment
              </h3>
              <button
                onClick={() => {
                  setRejectingPayment(null);
                  setRejectReasonPreset("Invalid Receipt/Screenshot");
                  setRejectReasonCustom("");
                }}
                className="p-1.5 rounded-lg hover:bg-gray-150 transition text-gray-400 hover:text-gray-750"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-5 space-y-4 text-xs">
              <p className="text-gray-500 font-medium leading-relaxed">
                Please specify the reason why you are rejecting this payment transaction. This reason will be logged and visible to the client.
              </p>

              <div className="space-y-3.5">
                <div>
                  <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                    Select Rejection Reason
                  </label>
                  <select
                    value={rejectReasonPreset}
                    onChange={(e) => {
                      setRejectReasonPreset(e.target.value);
                      if (e.target.value !== "Custom") {
                        setRejectReasonCustom("");
                      }
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-red-300 font-medium text-gray-800 text-xs shadow-sm cursor-pointer"
                  >
                    <option value="Invalid Receipt/Screenshot">Invalid Receipt/Screenshot</option>
                    <option value="Incorrect Amount Submitted">Incorrect Amount Submitted</option>
                    <option value="Cheque Bounced / Dishonored">Cheque Bounced / Dishonored</option>
                    <option value="Mismatched Bank/Cheque Details">Mismatched Bank/Cheque Details</option>
                    <option value="Duplicate Payment Submission">Duplicate Payment Submission</option>
                    <option value="Custom">Custom Reason...</option>
                  </select>
                </div>

                {rejectReasonPreset === "Custom" && (
                  <div className="animate-fadeIn">
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                      Enter Custom Reason
                    </label>
                    <textarea
                      placeholder="e.g., Transaction reference number not found in bank statement."
                      value={rejectReasonCustom}
                      onChange={(e) => setRejectReasonCustom(e.target.value)}
                      rows={3}
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-red-300 font-medium text-gray-800 text-xs shadow-sm resize-none"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2.5 p-5 border-t border-gray-100 bg-gray-50/50">
              <button
                type="button"
                onClick={async () => {
                  const finalReason = rejectReasonPreset === "Custom" ? rejectReasonCustom.trim() : rejectReasonPreset;
                  if (rejectReasonPreset === "Custom" && !finalReason) {
                    toast.error("Please enter a custom rejection reason");
                    return;
                  }
                  await handleVerifyPayment(
                    rejectingPayment.orderId,
                    rejectingPayment.paymentId,
                    "Reject",
                    finalReason
                  );
                  setRejectingPayment(null);
                  setRejectReasonPreset("Invalid Receipt/Screenshot");
                  setRejectReasonCustom("");
                }}
                className="flex-1 bg-red-600 hover:bg-red-700 text-white font-bold py-2 rounded-xl text-xs transition shadow-sm cursor-pointer text-center"
              >
                Reject Payment
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectingPayment(null);
                  setRejectReasonPreset("Invalid Receipt/Screenshot");
                  setRejectReasonCustom("");
                }}
                className="flex-1 border border-gray-200 bg-white hover:bg-gray-50 text-gray-750 font-bold py-2 rounded-xl text-xs transition cursor-pointer text-center shadow-xs"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
