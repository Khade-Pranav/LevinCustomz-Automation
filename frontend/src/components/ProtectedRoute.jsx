import { useEffect } from "react"
import { Navigate } from "react-router-dom"
import toast from "react-hot-toast"

export default function ProtectedRoute({ children, role }) {
  let user = null

  try {
    const raw = localStorage.getItem("user")
    const token = localStorage.getItem("token")
    if (raw && token) {
      user = JSON.parse(raw)
      if (!user?.role || !user?.id) {
        localStorage.removeItem("user")
        localStorage.removeItem("token")
        localStorage.removeItem("adminNotifications")
        localStorage.removeItem("adminLastSeenTime")
        localStorage.removeItem("adminLoginTime")
        localStorage.removeItem("distributorNotifications")
        localStorage.removeItem("lastSeenTime")
        localStorage.removeItem("distributorLoginTime")
        user = null
      }
    }
  } catch {
    localStorage.removeItem("user")
    localStorage.removeItem("token")
    localStorage.removeItem("adminNotifications")
    localStorage.removeItem("adminLastSeenTime")
    localStorage.removeItem("adminLoginTime")
    localStorage.removeItem("distributorNotifications")
    localStorage.removeItem("lastSeenTime")
    localStorage.removeItem("distributorLoginTime")
    user = null
  }

  useEffect(() => {
    if (!user) {
      toast.error("Please login to continue", { id: "auth" })
    } else if (role && user.role !== role) {
      toast.error("Access denied", { id: "role" })
    }
  }, [user, role])

  if (!user) {
    const loginDest = role === "distributor" ? "/distributor/login" : "/login"
    return <Navigate to={loginDest} replace />
  }

  if (role && user.role !== role) {
    const home =
      user.role === "admin"       ? "/admin/dashboard" :
      user.role === "distributor" ? "/distributor/home" :
                                    "/"
    return <Navigate to={home} replace />
  }

  return children
}
