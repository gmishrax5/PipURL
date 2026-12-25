import { useState } from 'react';
import { Link, useRouter, useRouterState } from '@tanstack/react-router';
import { useLogoutMutation } from '../queries/auth.queries';
import { selectAuthUser } from '../store/authSlice';
import { useAppSelector } from '../store/hooks';

// Top navigation bar powered by Redux auth state + TanStack Query logout mutation:
// shows Login when logged out, or user name + Dashboard (on /) + Logout when logged in.
function Navbar() {
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const logoutMutation = useLogoutMutation();
  const [logoutError, setLogoutError] = useState('');
  const showDashboardLink = Boolean(user) && pathname === '/';

  // Clear cookie on server, reset Redux + Query caches, and sync router context
  async function handleLogout() {
    setLogoutError('');
    try {
      await logoutMutation.mutateAsync();
      if (pathname === '/') {
        await router.invalidate();
      } else {
        await router.navigate({ to: '/' });
      }
    } catch (error: unknown) {
      setLogoutError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not log out. Please try again.'
      );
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
                onClick={() => void handleLogout()}
                disabled={logoutMutation.isPending}
                className="cursor-pointer rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {logoutMutation.isPending ? 'Logging out...' : 'Logout'}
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
        <p
          className="border-t border-red-200 bg-red-50 px-4 py-1.5 text-center text-xs text-red-600"
          role="alert"
        >
          {logoutError}
        </p>
      )}
    </header>
  );
}

export default Navbar;
