import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  withCredentials: true,
})

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Redirect to login on 401
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const msg = error.response?.data?.message || 'Session expired. Please login again.'
      sessionStorage.setItem('session_message', msg)
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      localStorage.removeItem('adminNotifications')
      localStorage.removeItem('adminLastSeenTime')
      localStorage.removeItem('adminLoginTime')
      localStorage.removeItem('distributorNotifications')
      localStorage.removeItem('lastSeenTime')
      localStorage.removeItem('distributorLoginTime')
      window.location.href = '/'
    }
    return Promise.reject(error)
  }
)

export default api
