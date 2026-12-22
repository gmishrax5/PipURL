import { useState } from 'react'
import { Link, useRouteContext, useRouter, useRouterState } from '@tanstack/react-router'
import { logoutUser } from '../api/user.api.js'

// Top navigation bar with the app name on the left and Login (or Dashboard + Logout) on the right.
function Navbar() {
  const router = useRouter()
  const { user } = useRouteContext({ from: '__root__' })
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const showDashboardLink = Boolean(user) && pathname === '/'

  // Clear the auth cookie on the server, refresh route context, and go back to /
  async function handleLogout() {
    setLogoutError('')
    setLoggingOut(true)
    try {
      await logoutUser()
      await router.navigate({ to: '/' })
      await router.invalidate()
    } catch (error) {
      setLogoutError(error?.message || 'Could not log out. Please try again.')
    } finally {
      setLoggingOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-10 border-b border-gray-200 bg-white">
      <nav className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        {/* Left side: app name */}
        <Link to="/" className="text-lg font-bold text-gray-900 hover:text-blue-600">
          PipURL
        </Link>

        {/* Right side: show Dashboard only when authenticated on /, Logout when logged in, otherwise Login */}
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-gray-600 sm:inline">{user.name}</span>
              {showDashboardLink && (
                <Link
                  to="/dashboard"
                  className="text-sm font-medium text-gray-700 hover:text-blue-600"
                >
                  Dashboard
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="cursor-pointer rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              className="rounded-md bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Login
            </Link>
          )}
        </div>
      </nav>

      {/* Surface logout errors rather than failing silently */}
      {logoutError && (
        <p className="border-t border-red-200 bg-red-50 px-4 py-1.5 text-center text-xs text-red-600" role="alert">
          {logoutError}
        </p>
      )}
    </header>
  )
}

export default Navbar
