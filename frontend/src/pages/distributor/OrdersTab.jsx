import { useEffect, useState, useMemo } from "react"
import { useSearchParams } from "react-router-dom"
import api from "../../services/api"
import toast from "react-hot-toast"
import qrCodeImg from "../../assets/gp qr image.png"
import { MdSearch, MdClose, MdSort, MdQrCode2, MdPhone, MdEmail, MdImage, MdFilterList } from "react-icons/md"

const statusStyle = {
  "Approved":             "bg-green-100 text-green-700 border-green-200",
  "Pending Review":       "bg-orange-100 text-orange-700 border-orange-200",
  "Pending Verification": "bg-orange-100 text-orange-700 border-orange-200",
  "Rejected":             "bg-red-100 text-red-700 border-red-200",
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
  { label: "Oldest first", value: "date_asc"  },
  { label: "Amount ↑",    value: "amt_asc"   },
  { label: "Amount ↓",    value: "amt_desc"  },
]

// Quick date presets
const DATE_PRESETS = [
  { label: "All time",   days: null },
  { label: "Last 7d",    days: 7    },
  { label: "Last 30d",   days: 30   },
  { label: "Last 90d",   days: 90   },
]

export default function OrdersTab() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders]       = useState([])
  const [loading, setLoading]     = useState(true)
  const [selectedOrderForQr, setSelectedOrderForQr] = useState(null)
  const [detailsModal, setDetailsModal] = useState(null)
  const [paymentDetailModal, setPaymentDetailModal] = useState(null)
  const [chequeModal, setChequeModal] = useState(null)

  const [paymentMethodTab, setPaymentMethodTab] = useState("online")
  const [submittingPayment, setSubmittingPayment] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [chequeNumber, setChequeNumber] = useState("")
  const [bankName, setBankName] = useState("")
  const [chequeDate, setChequeDate] = useState("")
  const [chequeImage, setChequeImage] = useState(null)
  const [ocrLoading, setOcrLoading] = useState(false)

  useEffect(() => {
    if (selectedOrderForQr) {
      setPaymentAmount(selectedOrderForQr.dueAmount || selectedOrderForQr.totalAmount || "")
      setChequeNumber("")
      setBankName("")
      setChequeDate("")
      setChequeImage(null)
      setPaymentMethodTab("online")
    }
  }, [selectedOrderForQr])

  const qrCodeUrl = import.meta.env.VITE_QR_CODE_URL || qrCodeImg

  // ── filter state ────────────────────────────────────────────────────────────
  const [search,    setSearch]    = useState("")
  const [status,    setStatus]    = useState(() => searchParams.get("status") || "All")
  const [sortBy,    setSortBy]    = useState("date_desc")
  const [preset,    setPreset]    = useState("All time")
  const [dateFrom,  setDateFrom]  = useState("")
  const [dateTo,    setDateTo]    = useState("")
  const [showAdv,   setShowAdv]   = useState(false)
  const [filterPaymentStatus, setFilterPaymentStatus] = useState("All")
  const [filterPendingVerification, setFilterPendingVerification] = useState("All")

  useEffect(() => {
    const urlStatus = searchParams.get("status") || "All"
    setStatus(urlStatus)
  }, [searchParams])

  useEffect(() => {
    api.get("/orders/mine")
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load orders"))
      .finally(() => setLoading(false))
  }, [])

  const handleNotifyOnlinePayment = async () => {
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
      if (chequeImage) {
        formData.append("chequeImage", chequeImage);
      }

      await api.post(`/orders/${selectedOrderForQr._id}/notify-online`, formData, {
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
      if (data.chequeAmount) setPaymentAmount(data.chequeAmount)
      
      toast.success("Cheque scanned successfully! Review and edit details below.", { id: toastId })
    } catch (err) {
      console.error("AI Cheque scan failed:", err)
      toast.error("Auto-scan failed. You can still enter details manually below.", { id: toastId })
    } finally {
      setOcrLoading(false)
    }
  }

  const handleNotifyChequePayment = async () => {
    const amt = Number(paymentAmount);
    if (!paymentAmount || isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid amount greater than zero");
      return;
    }
    if (amt > selectedOrderForQr.dueAmount) {
      toast.error(`Amount cannot exceed the remaining due of ₹${selectedOrderForQr.dueAmount.toLocaleString()}`);
      return;
    }
    if (!chequeNumber.trim()) {
      toast.error("Please enter cheque number");
      return;
    }
    if (!bankName.trim()) {
      toast.error("Please enter bank name");
      return;
    }
    if (!chequeImage) {
      toast.error("Please upload cheque image");
      return;
    }

    setSubmittingPayment(true);
    try {
      const formData = new FormData();
      formData.append("amount", amt);
      formData.append("chequeNumber", chequeNumber.trim());
      formData.append("bankName", bankName.trim());
      formData.append("chequeDate", chequeDate.trim());
      formData.append("chequeImage", chequeImage);

      await api.post(`/orders/${selectedOrderForQr._id}/submit-cheque`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      toast.success("Cheque submitted successfully for verification! Admin will verify soon.");
      setSelectedOrderForQr(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit cheque payment");
    } finally {
      setSubmittingPayment(false);
    }
  };

  // Apply preset to date range
  const applyPreset = (p) => {
    setPreset(p.label)
    if (!p.days) { setDateFrom(""); setDateTo(""); return }
    const to   = new Date()
    const from = new Date(); from.setDate(from.getDate() - p.days)
    setDateFrom(from.toISOString().slice(0, 10))
    setDateTo(to.toISOString().slice(0, 10))
  }

  // ── derived list ────────────────────────────────────────────────────────────
  const displayed = useMemo(() => {
    let list = [...orders]

    if (search.trim()) {
      const q = search.trim().toLowerCase()
      list = list.filter((o) =>
        o._id.slice(-6).toLowerCase().includes(q) ||
        (o.chequeNumber || "").toLowerCase().includes(q) ||
        (o.bankName || "").toLowerCase().includes(q) ||
        (o.products || []).some((item) => item.name?.toLowerCase().includes(q))
      )
    }

    if (status !== "All") {
      list = list.filter((o) => {
        const currentStatus = o.orderStatus || o.status;
        if (status === "Pending Review" && currentStatus === "Pending Verification") return true;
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

    if (dateFrom) list = list.filter((o) => new Date(o.createdAt) >= new Date(dateFrom))
    if (dateTo)   list = list.filter((o) => new Date(o.createdAt) <= new Date(dateTo + "T23:59:59"))

    list.sort((a, b) => {
      if (sortBy === "date_desc") return new Date(b.createdAt) - new Date(a.createdAt)
      if (sortBy === "date_asc")  return new Date(a.createdAt) - new Date(b.createdAt)
      if (sortBy === "amt_asc")   return (a.totalAmount || 0) - (b.totalAmount || 0)
      if (sortBy === "amt_desc")  return (b.totalAmount || 0) - (a.totalAmount || 0)
      return 0
    })
    return list
  }, [orders, search, status, sortBy, dateFrom, dateTo, filterPaymentStatus, filterPendingVerification])

  const [currentPage, setCurrentPage] = useState(1)
  useEffect(() => {
    setCurrentPage(1)
  }, [search, status, sortBy, dateFrom, dateTo, filterPaymentStatus, filterPendingVerification])

  const itemsPerPage = 10
  const totalPages = Math.ceil(displayed.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedDisplayed = useMemo(() => {
    return displayed.slice(startIndex, startIndex + itemsPerPage)
  }, [displayed, startIndex])

  const chips = []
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
  if (dateFrom)         chips.push({ key: "from",   label: `From: ${dateFrom}`, clear: () => { setDateFrom(""); setPreset("All time") } })
  if (dateTo)           chips.push({ key: "to",     label: `To: ${dateTo}`,     clear: () => { setDateTo("");   setPreset("All time") } })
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
    setSearch(""); setStatus("All"); setSortBy("date_desc")
    setDateFrom(""); setDateTo(""); setPreset("All time")
    setFilterPaymentStatus("All")
    setFilterPendingVerification("All")
    setSearchParams({})
  }

  if (loading) return <p className="text-sm text-gray-400 py-8 text-center">Loading orders...</p>

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-black text-gray-900 font-sans tracking-tight">Order History</h2>
          <p className="text-xs text-gray-500 mt-1">Review and manage your placed orders and payment history</p>
        </div>
        <span className="text-xs font-bold text-gray-400 bg-gray-100/80 border border-gray-200 px-3 py-1 rounded-xl shadow-2xs">
          {displayed.length} order{displayed.length !== 1 ? "s" : ""} found
        </span>
      </div>

      {/* ── Search + filter bar ── */}
      <div className="flex flex-wrap gap-3 items-center mb-4">
        {/* Search */}
        <div className="relative flex-1 min-w-56">
          <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search order ID, product, cheque, bank…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent transition bg-white shadow-sm font-medium"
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
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                status === s
                  ? s === "Approved" ? "bg-green-600 text-white border-transparent"
                    : s === "Rejected" ? "bg-red-500 text-white border-transparent"
                      : s === "Pending Verification" || s === "Pending Review" ? "bg-orange-500 text-white border-transparent"
                        : "bg-gray-900 text-white border-transparent"
                  : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
              }`}
            >
              {s === "Pending Verification" || s === "Pending Review" ? "Pending" : s}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div className="relative">
          <MdSort className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="pl-8 pr-3 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition bg-white text-gray-700 appearance-none cursor-pointer font-bold"
          >
            {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        {/* Advanced filter toggle */}
        <button
          onClick={() => setShowAdv(!showAdv)}
          className={`flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
            showAdv ? "bg-gray-900 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-gray-400"
          }`}
        >
          <MdFilterList size={15} /> Filters {showAdv ? "▲" : "▼"}
        </button>
      </div>

      {/* ── Custom date range panel ── */}
      {showAdv && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-4 shadow-sm animate-fadeIn">
          {/* Quick presets */}
          <div className="border-b border-gray-100 pb-3.5 mb-3.5">
            <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Quick Date Presets</span>
            <div className="flex flex-wrap gap-1.5">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  onClick={() => applyPreset(p)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    preset === p.label ? "bg-indigo-600 text-white border-transparent" : "bg-white border-gray-200 text-gray-600 hover:border-indigo-400"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">From Date</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPreset("Custom") }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">To Date</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPreset("Custom") }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Payment Status</label>
              <select
                value={filterPaymentStatus}
                onChange={(e) => setFilterPaymentStatus(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white font-semibold text-gray-700 cursor-pointer"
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
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-gray-900 bg-white font-semibold text-gray-700 cursor-pointer"
              >
                <option value="All">All Verification States</option>
                <option value="Yes">Has Pending Verification Payments</option>
                <option value="No">No Pending Verification Payments</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── Active chips ── */}
      {chips.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4 items-center animate-fadeIn">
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

      {/* ── Orders list ── */}
      {displayed.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded-2xl border border-gray-100 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center mb-3">
            <span className="text-xl">📄</span>
          </div>
          <p className="text-sm font-medium text-gray-500">{orders.length === 0 ? "No orders yet" : "No orders match filters"}</p>
          <p className="text-xs text-gray-400 mt-1">{orders.length === 0 ? "Place an order from the catalog" : ""}</p>
          {chips.length > 0 && (
            <button onClick={resetAll} className="mt-3 text-xs text-indigo-600 hover:underline">
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3 font-medium text-xs">Order Date</th>
                  <th className="px-5 py-3 font-medium text-xs">Order ID</th>
                  <th className="px-5 py-3 font-medium text-xs">Products</th>
                  <th className="px-5 py-3 font-medium text-xs">Total Amount</th>
                  <th className="px-5 py-3 font-medium text-xs">Order Status</th>
                  <th className="px-5 py-3 font-medium text-xs">Payment Status</th>
                </tr>
              </thead>
              <tbody>
                {paginatedDisplayed.map((order) => {
                  const curStatus = order.orderStatus || order.status;
                  const displayStatus = curStatus === "Pending Verification" || curStatus === "Pending Review" ? "Pending Review" : curStatus;
                  const hasPending = order.pendingPayments && order.pendingPayments.length > 0;

                  let rowBgClass = "hover:bg-gray-50/50";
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
                      key={order._id}
                      onClick={() => setDetailsModal(order)}
                      className={`border-b border-gray-50 last:border-0 transition text-xs cursor-pointer animate-fadeIn ${rowBgClass}`}
                    >
                      <td className="px-5 py-3 font-medium text-gray-500 whitespace-nowrap">
                        {new Date(order.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td className="px-5 py-3 font-semibold text-indigo-600">
                        #{order._id.slice(-6).toUpperCase()}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex gap-1.5 flex-wrap max-w-xs">
                          {order.products?.map((item, i) => (
                            <span key={i} className="inline-block text-[10px] bg-gray-100/90 text-gray-600 px-1.5 py-0.5 rounded font-bold border border-gray-200/50">
                              {item.name}{item.size ? ` (${item.size})` : ""} × {item.qty}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-5 py-3 font-bold text-gray-900">
                        ₹{order.totalAmount?.toLocaleString()}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full border whitespace-nowrap ${statusStyle[curStatus] || "bg-gray-100 text-gray-600"}`}>
                          {displayStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between gap-3 w-full">
                          {getPaymentBadge(order.paymentStatus, order.dueAmount)}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailsModal(order)}
                              className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-3 py-1.5 rounded-xl transition cursor-pointer whitespace-nowrap"
                            >
                              Details
                            </button>
                            {(order.paymentStatus === "Pending Payment" || order.paymentStatus === "Partially Paid") && (
                              <button
                                onClick={() => setSelectedOrderForQr(order)}
                                className="flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold px-3 py-1.5 rounded-xl border border-indigo-100 transition shadow-xs cursor-pointer whitespace-nowrap"
                              >
                                <MdQrCode2 size={13} />
                                <span>Pay Now</span>
                              </button>
                            )}
                          </div>
                        </div>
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
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-gray-500 hover:text-gray-950 hover:bg-gray-55 transition disabled:opacity-30 disabled:hover:text-gray-550 disabled:hover:bg-transparent cursor-pointer"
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
                        : "text-gray-500 hover:text-gray-950 hover:bg-gray-50 cursor-pointer"
                      }`}
                    >
                      {page}
                    </button>
                  ))}

                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-gray-500 hover:text-gray-950 hover:bg-gray-55 transition disabled:opacity-30 disabled:hover:text-gray-550 disabled:hover:bg-transparent cursor-pointer"
                >
                  Next ⟩
                </button>
              </div>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                Showing {startIndex + 1}–{Math.min(startIndex + itemsPerPage, displayed.length)} of {displayed.length} orders
              </p>
            </div>
          )}
        </>
      )}

      {/* QR Code Payment Modal */}
      {selectedOrderForQr && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setSelectedOrderForQr(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-50 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                  <MdQrCode2 size={22} className="text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-900">Pay for Order</h3>
                  <p className="text-[10px] text-gray-400 font-medium">Scan with any UPI app</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedOrderForQr(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-400 hover:text-gray-600"
              >
                <MdClose size={18} />
              </button>
            </div>

            {/* Payment Method Selector Tab */}
            <div className="flex bg-gray-100 p-1 rounded-xl border border-gray-200 gap-1 shadow-inner text-xs">
              <button
                type="button"
                onClick={() => { setPaymentMethodTab("online"); setChequeImage(null); }}
                className={`flex-1 py-2 rounded-lg font-bold transition ${
                  paymentMethodTab === "online"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                📱 Online QR Code
              </button>
              <button
                type="button"
                onClick={() => { setPaymentMethodTab("cheque"); setChequeImage(null); }}
                className={`flex-1 py-2 rounded-lg font-bold transition ${
                  paymentMethodTab === "cheque"
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-gray-500 hover:text-gray-900"
                }`}
              >
                🏦 Submit Cheque (Admin Cheque)
              </button>
            </div>

            {/* Horizontal Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
              {paymentMethodTab === "online" ? (
                <>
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
                      {chequeImage ? (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase mb-1 text-left">Receipt Preview (Click to change)</p>
                          <img
                            src={URL.createObjectURL(chequeImage)}
                            alt="Receipt Preview"
                            className="w-full h-32 object-cover rounded-xl shadow-md border border-gray-200 hover:opacity-90 transition"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-24 rounded-xl bg-gray-50 border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-1.5 text-gray-400 hover:bg-gray-100 hover:border-gray-300 transition">
                          <MdImage size={24} className="text-indigo-500" />
                          <span className="text-[10px] font-bold">Upload Payment Receipt / Screenshot</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => setChequeImage(e.target.files[0])}
                        className="hidden"
                      />
                    </label>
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
                          'Click "I\'ve Paid" below to notify the admin',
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

                    <button
                      onClick={handleNotifyOnlinePayment}
                      disabled={submittingPayment}
                      className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs rounded-xl transition shadow-md flex items-center justify-center cursor-pointer disabled:opacity-50"
                    >
                      {submittingPayment ? "Submitting..." : "I've Paid"}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  {/* Left Column: Cheque Upload Preview */}
                  <div className="bg-gradient-to-b from-slate-50 to-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
                    <h4 className="text-xs font-extrabold text-gray-400 uppercase tracking-wider">Cheque Photo Preview</h4>
                    <label className="block cursor-pointer">
                      {chequeImage ? (
                        <div>
                          <p className="text-[10px] font-bold text-gray-400 uppercase mb-1 text-left">Cheque Preview (Click to change)</p>
                          <img
                            src={URL.createObjectURL(chequeImage)}
                            alt="Cheque Preview"
                            className="w-full h-32 object-cover rounded-xl shadow-md border border-gray-200 hover:opacity-90 transition"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-32 rounded-xl bg-gray-50 border-2 border-dashed border-gray-250 flex flex-col items-center justify-center gap-2 text-gray-400 hover:bg-gray-100 hover:border-gray-300 transition">
                          <MdImage size={32} />
                          <span className="text-[10px] font-bold">Select cheque photo to preview</span>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files[0]
                          if (file) {
                            setChequeImage(file)
                            handleOcrProcess(file)
                          }
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Right Column: Cheque Form */}
                  <div className="space-y-3.5 text-xs text-left">
                    <div className="bg-amber-50 border border-amber-100 rounded-xl p-3.5 mb-1 text-amber-800">
                      <p className="text-[11px] leading-relaxed font-semibold">
                        🏦 Please make the cheque payable to <strong>Levin Customz Pvt. Ltd.</strong> and enter the exact transaction coordinates below.
                      </p>
                    </div>

                    <div className="space-y-3">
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

                    {ocrLoading ? (
                      <div className="col-span-2 flex items-center gap-2 text-xs text-indigo-600 py-2.5 font-bold">
                        <span className="w-4 h-4 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                        Extracting cheque details using AI...
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Cheque Number</label>
                          <input
                            type="text"
                            placeholder="6-digit Cheque Number"
                            value={chequeNumber}
                            onChange={(e) => setChequeNumber(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-55 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Drawn Bank Name</label>
                          <input
                            type="text"
                            placeholder="e.g. HDFC Bank, ICICI Bank"
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-55 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                          />
                        </div>

                        <div className="col-span-2">
                          <label className="block text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Cheque Date</label>
                          <input
                            type="text"
                            placeholder="YYYY-MM-DD"
                            value={chequeDate}
                            onChange={(e) => setChequeDate(e.target.value)}
                            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 bg-gray-55 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                          />
                        </div>
                      </>
                    )}

                    <button
                      onClick={handleNotifyChequePayment}
                      disabled={submittingPayment}
                      className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-xs rounded-xl transition shadow-md flex items-center justify-center cursor-pointer disabled:opacity-50 mt-4"
                    >
                      {submittingPayment ? "Submitting..." : "Submit Cheque Payment"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      {detailsModal && (
        <div
          className="fixed inset-0 bg-black/50 z-40 flex justify-end transition-opacity duration-300 animate-fadeIn"
          onClick={() => setDetailsModal(null)}
        >
          <div
            className="bg-white w-full max-w-lg h-full shadow-2xl flex flex-col p-6 overflow-y-auto animate-slideLeft"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-4">
              <div>
                <h2 className="text-lg font-bold text-gray-900">Order Details</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  ID: #{detailsModal._id.slice(-6).toUpperCase()} · {new Date(detailsModal.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "numeric" })}
                </p>
              </div>
              <button
                onClick={() => setDetailsModal(null)}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition text-gray-400 hover:text-gray-600"
              >
                <MdClose size={20} />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 space-y-6">
              {/* Products List */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">Products Ordered</h3>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {detailsModal.products?.map((item, idx) => (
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

              {/* Payment Method Details */}
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Initial Payment Details</h3>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${detailsModal.paymentMode === "online"
                      ? "bg-blue-50 text-blue-700 border-blue-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}>
                    {detailsModal.paymentMode === "online" ? "📱 Online QR" : "🏦 Cheque"}
                  </span>
                </div>
                {detailsModal.paymentMode === "check" ? (
                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                    <div>
                      <span className="font-bold text-[10px] text-gray-400 block uppercase tracking-wider">Cheque Number</span>
                      <p className="font-semibold text-gray-800">{detailsModal.chequeNumber || "—"}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[10px] text-gray-400 block uppercase tracking-wider">Bank Name</span>
                      <p className="font-semibold text-gray-800">{detailsModal.bankName || "—"}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[10px] text-gray-400 block uppercase tracking-wider">Cheque Date</span>
                      <p className="font-semibold text-gray-800">{detailsModal.chequeDate || "—"}</p>
                    </div>
                    <div>
                      <span className="font-bold text-[10px] text-gray-400 block uppercase tracking-wider">Cheque Amount</span>
                      <p className="font-semibold text-gray-800">₹{detailsModal.chequeAmount?.toLocaleString() || "—"}</p>
                    </div>
                    {detailsModal.chequeImage && (
                      <div className="col-span-2 mt-2 pt-2 border-t border-gray-150">
                        <button
                          type="button"
                          onClick={() => setChequeModal(detailsModal.chequeImage)}
                          className="flex items-center gap-1.5 text-xs text-indigo-650 hover:text-indigo-800 font-bold transition cursor-pointer"
                        >
                          <MdImage size={15} /> View Cheque Image
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs space-y-2 text-gray-700">
                    <p className="text-gray-500">Paid directly via online QR transfer.</p>
                    {detailsModal.chequeImage && (
                      <div className="pt-2 border-t border-gray-150">
                        <button
                          type="button"
                          onClick={() => setChequeModal(detailsModal.chequeImage)}
                          className="flex items-center gap-1.5 text-xs text-indigo-650 hover:text-indigo-800 font-bold transition cursor-pointer"
                        >
                          <MdImage size={15} /> View Payment Receipt
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Payment History Timeline */}
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2.5">Payment History</h3>
                {detailsModal.paymentHistory && detailsModal.paymentHistory.length > 0 ? (
                  <div className="relative border-l border-indigo-100 ml-2.5 pl-4 space-y-4 py-1 text-xs">
                    {detailsModal.paymentHistory.map((pmt, i) => (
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
                              <p className={`text-xs ${pmt.status === "Rejected" ? "line-through text-gray-400 font-semibold" : "font-bold text-gray-800"}`}>
                                ₹{pmt.amount?.toLocaleString()}
                              </p>
                              {pmt.status === "Rejected" && (
                                <span className="inline-block font-extrabold text-[8px] uppercase tracking-wider bg-red-650 text-white px-1.5 py-0.5 rounded shadow-xs">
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
                            <p className={`text-[10px] mt-0.5 italic ${pmt.status === "Rejected" ? "text-red-600/90 font-medium" : "text-gray-500"}`}>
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

              {/* Submitted Payments Awaiting Verification */}
              {detailsModal.pendingPayments && detailsModal.pendingPayments.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 space-y-3 shadow-xs animate-fadeIn">
                  <h4 className="text-xs font-bold text-orange-850 flex items-center gap-1 uppercase tracking-wider">
                    ⚠️ Submitted Payments Awaiting Verification
                  </h4>
                  <div className="space-y-3">
                    {detailsModal.pendingPayments.map((pmt) => (
                      <div key={pmt._id} className="bg-white border border-orange-100 rounded-lg p-3 space-y-2 text-xs shadow-xs">
                        <div className="flex justify-between items-center">
                          <p className="font-bold text-gray-800">
                            Amount: ₹{pmt.amount?.toLocaleString()}
                            <span className="inline-block font-bold text-[9px] px-1.5 py-0.5 rounded border border-amber-200 bg-amber-50 text-amber-705 ml-2">
                              {pmt.method}
                            </span>
                          </p>
                          <p className="text-[10px] text-gray-400 font-medium">
                            {new Date(pmt.date).toLocaleDateString("en-IN")}
                          </p>
                        </div>
                        {pmt.method === "Cheque" && (
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-gray-600 bg-gray-50 p-2.5 rounded-lg border border-gray-150">
                            <div>
                              <span className="text-[9px] text-gray-400 font-bold block uppercase tracking-wider">Cheque Number</span>
                              <p className="font-semibold text-gray-800">{pmt.chequeNumber || "—"}</p>
                            </div>
                            <div>
                              <span className="text-[9px] text-gray-400 font-bold block uppercase tracking-wider">Bank Name</span>
                              <p className="font-semibold text-gray-800">{pmt.bankName || "—"}</p>
                            </div>
                            <div className="col-span-2 mt-1">
                              <span className="text-[9px] text-gray-400 font-bold block uppercase tracking-wider">Cheque Date</span>
                              <p className="font-semibold text-gray-800">{pmt.chequeDate || "—"}</p>
                            </div>
                          </div>
                        )}
                        {pmt.chequeImage && (
                          <div className="pt-1 mt-1 text-left">
                            <button
                              type="button"
                              onClick={() => setChequeModal(pmt.chequeImage)}
                              className="text-[10px] font-bold text-indigo-650 hover:text-indigo-805 underline cursor-pointer"
                            >
                              View Submitted {pmt.method === "Cheque" ? "Cheque Image" : "Payment Receipt"}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pay Now Button Inside Drawer if pending */}
              {(detailsModal.paymentStatus === "Pending Payment" || detailsModal.paymentStatus === "Partially Paid") && (
                <div className="border-t border-gray-100 pt-4">
                  <button
                    onClick={() => {
                      setDetailsModal(null);
                      setSelectedOrderForQr(detailsModal);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-750 text-white font-bold py-3 rounded-xl transition shadow-md cursor-pointer"
                  >
                    <MdQrCode2 size={16} /> Pay Now
                  </button>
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
                    <p className="font-bold text-indigo-650 mt-0.5">
                      Initial Order Payment
                    </p>
                  </div>
                )}
                {paymentDetailModal.note && (
                  <div className={`col-span-2 border-t pt-2.5 mt-0.5 ${
                    paymentDetailModal.status === "Rejected" ? "border-red-100 bg-red-50/35 p-2 rounded-lg" : "border-gray-100"
                  }`}>
                    <p className={`font-semibold uppercase tracking-wider text-[10px] ${
                      paymentDetailModal.status === "Rejected" ? "text-red-505" : "text-gray-400"
                    }`}>
                      {paymentDetailModal.status === "Rejected" ? "Rejection Reason" : "Note / Memo"}
                    </p>
                    <p className={`mt-0.5 italic text-[11px] leading-relaxed ${
                      paymentDetailModal.status === "Rejected" ? "font-bold text-red-700" : "font-medium text-gray-805"
                    }`}>
                      "{paymentDetailModal.note}"
                    </p>
                  </div>
                )}
              </div>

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
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Cheque Date</p>
                    <p className="font-bold text-gray-800 mt-0.5">
                      {paymentDetailModal.chequeDate || (detailsModal && detailsModal.chequeDate) || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-gray-400 font-semibold uppercase tracking-wider text-[10px]">Cheque Amount</p>
                    <p className="font-bold text-gray-800 mt-0.5">
                      {paymentDetailModal.amount ? `₹${paymentDetailModal.amount.toLocaleString()}` : (detailsModal && detailsModal.chequeAmount ? `₹${detailsModal.chequeAmount.toLocaleString()}` : "—")}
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

      {/* Cheque Image Modal */}
      {chequeModal && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setChequeModal(null)}
        >
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3 border-b border-gray-100 pb-2">
              <p className="text-sm font-semibold text-gray-900">Attachment Image</p>
              <button onClick={() => setChequeModal(null)} className="p-1.5 rounded-lg hover:bg-gray-150 transition text-gray-450 hover:text-gray-755">
                <MdClose size={18} />
              </button>
            </div>
            <div className="bg-gray-50 rounded-xl overflow-hidden p-1.5 flex items-center justify-center border border-gray-100 shadow-inner">
              <img src={chequeModal} alt="Attachment" className="max-w-full max-h-96 object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
