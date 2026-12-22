import { Link, useRouteContext } from '@tanstack/react-router'

// Protected dashboard page for /dashboard.
// Receives the verified user from dashboardRoute's beforeLoad hook.
function DashboardPage() {
  const { user } = useRouteContext({ from: '/dashboard' })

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
