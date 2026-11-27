import { useState, useEffect } from "react"
import api from "../../services/api"
import toast from "react-hot-toast"
import {
  MdSearch, MdReceipt, MdPrint, MdClose,
} from "react-icons/md"

const statusStyle = {
  Approved:  { bg: "bg-emerald-50 text-emerald-700 border-emerald-100", dot: "bg-emerald-500" },
  Pending:   { bg: "bg-amber-50 text-amber-700 border-amber-100",     dot: "bg-amber-500 animate-pulse" },
  Rejected:  { bg: "bg-rose-50 text-rose-700 border-rose-100",         dot: "bg-rose-500" },
}

export default function CustomerOrdersTab() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  
  // Invoice Modal state
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [currentPage, setCurrentPage] = useState(1)

  // Reset page when search changes
  useEffect(() => {
    setCurrentPage(1)
  }, [search])

  const itemsPerPage = 10
  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedOrders = filteredOrders.slice(startIndex, startIndex + itemsPerPage)

  useEffect(() => {
    fetchOrders()
  }, [])

  function fetchOrders() {
    setLoading(true)
    api.get("/customer-orders/distributor")
      .then((res) => setOrders(res.data))
      .catch(() => toast.error("Failed to load customer orders"))
      .finally(() => setLoading(false))
  }


  const filteredOrders = orders.filter((o) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    const cust = o.customerId || {}
    return (
      o._id.toLowerCase().includes(q) ||
      (cust.name || "").toLowerCase().includes(q) ||
      (cust.email || "").toLowerCase().includes(q)
    )
  })

  const handlePrint = () => {
    window.print()
  }

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4">
        <div>
          <h2 className="text-xl font-black text-gray-900">Customer Orders</h2>
          <p className="text-xs text-gray-500 mt-1">Monitor retail orders placed by customers and download official invoices</p>
        </div>
        <button
          onClick={fetchOrders}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 rounded-xl transition"
        >
          Refresh Orders
        </button>
      </div>

      {/* Filter and Search */}
      <div className="relative max-w-md">
        <MdSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
        <input
          type="text"
          placeholder="Search by Order ID or customer name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-10 pr-4 py-2 text-xs border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 transition shadow-inner font-medium"
        />
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl border border-gray-100 p-5 animate-pulse shadow-sm">
              <div className="h-4 bg-gray-100 rounded w-28 mb-3" />
              <div className="h-3 bg-gray-50 rounded w-full" />
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-gray-100 shadow-sm text-center">
          <div className="w-14 h-14 rounded-full bg-gray-50 flex items-center justify-center mb-3 text-gray-300 shadow-inner">
            <MdReceipt size={24} />
          </div>
          <p className="text-sm font-bold text-gray-800">No customer orders found</p>
          <p className="text-xs text-gray-400 mt-0.5 max-w-xs">When your retail customers place orders, they will show up here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedOrders.map((order) => {
              const cust = order.customerId || { name: "Guest Customer", email: "" }
              const sty = statusStyle[order.status] || statusStyle.Pending
              return (
                <div key={order._id} className="bg-white rounded-2xl border border-gray-100 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4">
                  
                  {/* Top Info */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-xs font-black text-gray-900 uppercase">Order #{order._id.slice(-8).toUpperCase()}</p>
                        <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric", month: "short", year: "numeric"
                          })}
                        </p>
                      </div>
                      <span className={`flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border ${sty.bg}`}>
                        <span className={`w-1 h-1 rounded-full ${sty.dot}`} />
                        {order.status}
                      </span>
                    </div>

                    {/* Customer details */}
                    <div className="bg-gray-50 border border-gray-100 p-3 rounded-xl space-y-1 text-xs">
                      <p className="font-bold text-gray-800 leading-snug">{cust.name}</p>
                      {cust.email && <p className="text-[10px] text-gray-500 truncate">{cust.email}</p>}
                      {cust.contact && <p className="text-[10px] text-gray-500">{cust.contact}</p>}
                    </div>

                    {/* Products summary */}
                    <div className="flex flex-wrap gap-1.5">
                      {order.products?.map((p, i) => (
                        <span key={i} className="text-[10px] bg-indigo-50 border border-indigo-100/50 text-indigo-700 font-bold px-2.5 py-0.5 rounded-lg">
                          {p.name} (x{p.qty})
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Footer action */}
                  <div className="flex justify-between items-center border-t border-gray-50 pt-3 mt-1">
                    <div>
                      <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Total Value</p>
                      <p className="text-base font-black text-indigo-700">₹{order.totalAmount?.toLocaleString()}</p>
                    </div>

                    {order.status === "Approved" ? (
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="flex items-center gap-1 text-[11px] font-bold text-indigo-600 border border-indigo-200 hover:border-indigo-300 hover:bg-indigo-50 px-3.5 py-2 rounded-xl transition shadow-sm"
                      >
                        <MdPrint size={14} /> View Invoice
                      </button>
                    ) : (
                      <span className="text-[10px] text-gray-400 font-medium italic">Invoice on Admin Approval</span>
                    )}
                  </div>

                </div>
              )
            })}
          </div>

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

      {/* Invoice Modal for Printing */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-xl flex flex-col shadow-2xl relative max-h-[90vh] overflow-hidden">
            
            {/* Modal Actions */}
            <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 shrink-0 print:hidden">
              <h3 className="text-sm font-bold text-gray-900">Print Customer Invoice</h3>
              <div className="flex gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-sm"
                >
                  <MdPrint size={14} /> Print
                </button>
                <button
                  onClick={() => setSelectedOrder(null)}
                  className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100 transition"
                >
                  <MdClose size={18} />
                </button>
              </div>
            </div>

            {/* Printable Invoice Page */}
            <div className="p-8 overflow-y-auto print:p-0 print:overflow-visible">
              <div className="space-y-6 print:space-y-6">
                
                {/* Bill Header */}
                <div className="flex justify-between items-start border-b-2 border-gray-100 pb-5">
                  <div>
                    <h1 className="text-xl font-black text-gray-900 tracking-tight">LEVIN CUSTOMZ</h1>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mt-0.5">Premium LED Lighting Supplies</p>
                    <p className="text-[10px] text-gray-500 mt-2">12, High-Tech Industrial Zone, Phase 1</p>
                    <p className="text-[10px] text-gray-500">Mumbai, Maharashtra - 400011</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-white bg-emerald-600 border border-emerald-700 px-3 py-1 rounded-full uppercase tracking-wider">
                      PAID INVOICE
                    </span>
                    <p className="text-xs font-black text-gray-900 mt-4">Invoice #{selectedOrder._id.slice(-8).toUpperCase()}</p>
                    <p className="text-[10px] text-gray-500 mt-0.5">Date: {new Date(selectedOrder.createdAt).toLocaleDateString()}</p>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <p className="text-[9px] text-gray-400 font-black uppercase tracking-wider mb-1">Customer Details</p>
                    <p className="font-extrabold text-gray-900">{selectedOrder.customerId?.name || "Guest Customer"}</p>
                    <p className="text-gray-500 mt-0.5">{selectedOrder.customerId?.email}</p>
                    <p className="text-gray-500">{selectedOrder.customerId?.contact}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-gray-400 font-black uppercase tracking-wider mb-1">Billing Account</p>
                    <p className="font-bold text-gray-700">Verified Retail Customer</p>
                    <p className="text-[10px] text-indigo-600 font-bold mt-1">CST-{(selectedOrder.customerId?._id || "").slice(-8).toUpperCase()}</p>
                  </div>
                </div>

                {/* Product details table */}
                <div className="border border-gray-200 rounded-2xl overflow-hidden shadow-sm">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 font-bold text-gray-700">
                        <th className="p-3">Product Particulars</th>
                        <th className="p-3 text-center">Qty</th>
                        <th className="p-3 text-right">MRP Rate</th>
                        <th className="p-3 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {selectedOrder.products?.map((item, idx) => (
                        <tr key={idx} className="text-gray-700">
                          <td className="p-3 font-semibold text-gray-900">
                            {item.name}
                            <span className="block text-[9px] text-gray-400 font-medium uppercase mt-0.5">{item.category}</span>
                          </td>
                          <td className="p-3 text-center font-bold text-gray-900">{item.qty}</td>
                          <td className="p-3 text-right font-medium">₹{item.customerPrice?.toLocaleString()}</td>
                          <td className="p-3 text-right font-bold text-gray-900">
                            ₹{(item.customerPrice * item.qty).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-gradient-to-r from-indigo-50/50 to-purple-50/50 border-t border-gray-200 font-black">
                        <td colSpan="3" className="p-3 text-right text-gray-500 uppercase tracking-wider text-[10px]">Grand Total</td>
                        <td className="p-3 text-right text-indigo-700 text-sm">₹{selectedOrder.totalAmount?.toLocaleString()}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Notice */}
                <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 text-center text-[10px] text-gray-400 font-medium leading-relaxed">
                  💡 This invoice represents a fully-approved retail purchase order. Admin verified all supplies. Goods are delivered through standard distribution hubs. Thank you!
                </div>

              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  )
}
