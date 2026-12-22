import { useSelector } from 'react-redux'
import { Link } from '@tanstack/react-router'
import { selectAuthUser } from '../../store/slice/authSlice.js'

// Protected dashboard page for /dashboard.
// Reads the authenticated user directly from Redux store (guarded by dashboardRoute.beforeLoad).
function DashboardPage() {
  const user = useSelector(selectAuthUser)

  // Avoid flashing an empty greeting during logout transition
  if (!user) return null

  return (
    <section className="w-full max-w-md rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      <p className="mt-2 text-sm text-gray-600">
        Welcome back, <span className="font-medium text-gray-900">{user.name}</span>.
      </p>
      <Link
        to="/"
        className="mt-4 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
      >
        Go to URL Shortener
      </Link>
    </section>
  )
}

export default DashboardPage
