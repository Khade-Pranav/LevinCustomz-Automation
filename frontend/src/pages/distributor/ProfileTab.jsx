import { useEffect, useState } from "react"
import api from "../../services/api"
import toast from "react-hot-toast"
import { MdLock, MdPhone, MdLocationOn, MdFingerprint, MdCalendarToday, MdStorefront, MdVisibility, MdVisibilityOff } from "react-icons/md"

export default function ProfileTab() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })
  const [changing, setChanging] = useState(false)
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const fetchProfile = () => {
    setLoading(true)
    api.get("/auth/me")
      .then((res) => setProfile(res.data))
      .catch(() => toast.error("Failed to load profile details"))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    fetchProfile()
  }, [])

  const handleChangePassword = async (e) => {
    e.preventDefault()
    if (!passwords.currentPassword || !passwords.newPassword || !passwords.confirmPassword) {
      return toast.error("All password fields are required")
    }
    if (passwords.newPassword.length < 6) {
      return toast.error("New password must be at least 6 characters")
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast.error("Passwords do not match")
    }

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

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-pulse">
        <div className="w-80 h-48 bg-gray-200 rounded-3xl mb-8" />
        <div className="w-96 h-64 bg-gray-100 rounded-3xl" />
      </div>
    )
  }

  if (!profile) return null

  const formattedId = `DST-${profile._id.slice(-8).toUpperCase()}`
  const joinDate = new Date(profile.createdAt).toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  return (
    <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
      {/* ── Visual ID Card ── */}
      <div className="flex flex-col items-center">
        <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Official Digital ID Card</h3>

        {/* Glassmorphic ID Card */}
        <div className="relative w-full max-w-sm h-60 rounded-[28px] overflow-hidden shadow-2xl p-6 flex flex-col justify-between text-white border border-white/20 bg-gradient-to-br from-indigo-900 via-slate-900 to-black">
          {/* Card background glowing elements */}
          <div className="absolute -top-12 -right-12 w-40 h-40 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-12 -left-12 w-40 h-40 bg-pink-500/10 rounded-full blur-2xl pointer-events-none" />

          {/* Top header */}
          <div className="flex justify-between items-start z-10">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-pulse" />
                <span className="text-[10px] font-bold tracking-widest uppercase text-indigo-300">Levin Customz</span>
              </div>
              <p className="text-[9px] text-gray-400 uppercase tracking-wider font-semibold mt-0.5">Global Partner Network</p>
            </div>
            <span className="text-[9px] font-extrabold bg-indigo-500/20 text-indigo-300 px-2.5 py-0.5 rounded-full border border-indigo-500/30 uppercase tracking-widest">
              Distributor
            </span>
          </div>

          {/* Body Section */}
          <div className="flex gap-4 items-center my-auto z-10">
            {/* Avatar */}
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-indigo-500 to-pink-500 p-0.5 shadow-lg">
              <div className="w-full h-full bg-slate-900 rounded-[14px] flex items-center justify-center font-black text-xl text-white">
                {profile.name[0]}
              </div>
            </div>

            {/* Info details */}
            <div className="min-w-0">
              <h4 className="text-base font-extrabold truncate text-white leading-tight">{profile.name}</h4>
              <p className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider mt-0.5 flex items-center gap-1">
                <MdFingerprint size={12} className="text-indigo-400" /> {formattedId}
              </p>
              <div className="flex flex-col gap-0.5 mt-2">
                <p className="text-[10px] text-gray-300 flex items-center gap-1.5">
                  <MdStorefront size={11} className="text-gray-400" /> {profile.shopName}
                </p>
                {profile.contact && (
                  <p className="text-[10px] text-gray-300 flex items-center gap-1.5">
                    <MdPhone size={11} className="text-gray-400" /> {profile.contact}
                  </p>
                )}
                {profile.area && (
                  <p className="text-[10px] text-gray-300 flex items-center gap-1.5">
                    <MdLocationOn size={11} className="text-gray-400" /> {profile.area}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Footer info */}
          <div className="flex justify-between items-center border-t border-white/10 pt-3 mt-1 z-10">
            <div className="flex items-center gap-1 text-[9px] text-gray-400">
              <MdCalendarToday size={10} />
              <span>Joined {joinDate}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest">Active Partner</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            </div>
          </div>
        </div>
      </div>

      {/* ── Password Change Form ── */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-900">
            <MdLock size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">Change Password</h3>
            <p className="text-xs text-gray-400">Secure your distributor account</p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Current Password</label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type={showCurrentPassword ? "text" : "password"}
                placeholder="••••••••"
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
              />
              {passwords.currentPassword && (
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                >
                  {showCurrentPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">New Password</label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type={showNewPassword ? "text" : "password"}
                placeholder="Min. 6 characters"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
              />
              {passwords.newPassword && (
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                >
                  {showNewPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
                </button>
              )}
            </div>
            {passwords.newPassword && passwords.newPassword.length < 6 && (
              <p className="mt-1 text-xs text-red-500 font-semibold">New password must be at least 6 characters</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5">Confirm New Password</label>
            <div className="relative">
              <MdLock className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter new password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-gray-900 transition"
              />
              {passwords.confirmPassword && (
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition focus:outline-none"
                >
                  {showConfirmPassword ? <MdVisibilityOff size={18} /> : <MdVisibility size={18} />}
                </button>
              )}
            </div>
            {passwords.confirmPassword && passwords.newPassword && (
              passwords.newPassword !== passwords.confirmPassword ? (
                <p className="mt-1 text-xs text-red-500 font-semibold">Passwords do not match</p>
              ) : passwords.newPassword.length >= 6 ? (
                <p className="mt-1 text-xs text-green-600 font-semibold">Passwords match</p>
              ) : null
            )}
          </div>

          <button
            type="submit"
            disabled={changing}
            className="w-full py-3 rounded-xl bg-gray-900 hover:bg-gray-700 text-white font-semibold text-sm transition disabled:opacity-50 mt-2"
          >
            {changing ? "Updating Password…" : "Save New Password"}
          </button>
        </form>
      </div>
    </div>
  )
}
