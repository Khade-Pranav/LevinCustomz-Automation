import { MdPhone, MdEmail, MdLocationOn, MdAccessTime, MdHelpOutline } from "react-icons/md"

export default function ContactTab() {
  const supportContacts = [
    { label: "Phone Helpline", value: "+91 98765 43210", sub: "Mon-Sat, 9 AM - 6 PM IST", icon: MdPhone, color: "bg-indigo-50 text-indigo-600 border-indigo-100" },
    { label: "Alternate Support", value: "+91 87654 32109", sub: "Priority Partner Assistance", icon: MdPhone, color: "bg-purple-50 text-purple-600 border-purple-100" },
    { label: "Support Email", value: "support@levincustomz.com", sub: "Queries resolved in 24 hrs", icon: MdEmail, color: "bg-blue-50 text-blue-600 border-blue-100" },
  ]

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Overview Banner */}
      <div className="bg-gradient-to-r from-gray-900 via-slate-800 to-indigo-950 text-white rounded-3xl p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-pink-500/10 rounded-full blur-2xl pointer-events-none" />
        
        <div className="relative z-10 space-y-2.5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/20 text-indigo-300 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            Distributor Helpdesk
          </span>
          <h2 className="text-xl md:text-2xl font-black tracking-tight leading-tight">Partner Support Center</h2>
          <p className="text-xs text-gray-300 font-medium leading-relaxed">
            Need assistance with bulk rates, size availability, custom orders, or payment verification? 
            Our dedicated partner helpline is here to support your business expansion.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {supportContacts.map((contact, idx) => {
          const Icon = contact.icon
          return (
            <div key={idx} className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 flex flex-col justify-between hover:shadow-md transition duration-300">
              <div className="space-y-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border shadow-inner ${contact.color}`}>
                  <Icon size={22} />
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-black uppercase tracking-wider block">{contact.label}</span>
                  <p className="text-sm font-black text-gray-900 mt-1">{contact.value}</p>
                  <p className="text-[11px] text-gray-400 font-medium mt-1">{contact.sub}</p>
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* HQ Address & Working Hours */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-6">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <MdLocationOn size={18} className="text-indigo-600" />
            Corporate Headquarters
          </h3>
          
          <div className="space-y-4">
            <div className="flex gap-3 items-start">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                <MdLocationOn size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Levin Customz India</p>
                <p className="text-[11px] text-gray-500 font-medium mt-1 leading-relaxed">
                  123 LED Light Street, Industrial Area,<br />
                  Phase 2, New Delhi, Delhi - 110020, India
                </p>
              </div>
            </div>

            <div className="flex gap-3 items-start pt-2 border-t border-gray-50">
              <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center text-gray-400 shrink-0 shadow-inner">
                <MdAccessTime size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Working Hours</p>
                <p className="text-[11px] text-gray-500 font-medium mt-1">
                  Monday to Saturday: 9:00 AM - 6:00 PM IST<br />
                  <span className="text-red-500 font-bold text-[10px]">Closed on Sundays & National Holidays</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Distributor Operations Guide */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-6">
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <MdHelpOutline size={18} className="text-indigo-600" />
            Distributor Quick Guide
          </h3>

          <div className="space-y-3">
            <div className="p-3 bg-indigo-50/50 border border-indigo-100 rounded-2xl text-[11px] text-indigo-950 font-medium leading-relaxed">
              💡 <span className="font-bold text-indigo-900">Payment Verification:</span> Cheque payments take 2-3 business days to clear. For instant processing, use UPI/QR payment modes during checkout.
            </div>
            <div className="p-3 bg-purple-50/50 border border-purple-100 rounded-2xl text-[11px] text-purple-950 font-medium leading-relaxed">
              📦 <span className="font-bold text-purple-900">Custom Size Orders:</span> If a custom dimension isn't listed in the inventory tab, call support to add bespoke attributes to the product line.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
