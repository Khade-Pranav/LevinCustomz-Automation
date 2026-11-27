import { useNavigate } from "react-router-dom"

export default function NotFound() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center text-center px-6">
      <p className="text-8xl font-black text-gray-200">404</p>
      <h1 className="text-xl font-bold text-gray-900 mt-4">Page not found</h1>
      <p className="text-sm text-gray-500 mt-2">The page you're looking for doesn't exist.</p>
      <button
        onClick={() => navigate("/")}
        className="mt-6 bg-gray-900 text-white text-sm font-medium px-5 py-2.5 rounded-lg hover:bg-gray-700 transition"
      >
        Go to Login
      </button>
    </div>
  )
}
