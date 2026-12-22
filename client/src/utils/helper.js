import { redirect } from '@tanstack/react-router'
import { login, logout } from '../../store/slice/authSlice.js'
import { authMeQueryOptions } from '../queries/auth.queries.js'

// Hydrate Redux auth state using TanStack Query's cached GET /api/auth/me query.
// Keeps sessions persistent across reloads while preventing redundant /me network calls.
export async function ensureAuthSession({ store, queryClient }) {
  const auth = store.getState().auth
  if (auth.initialized) {
    return auth
  }

  try {
    const user = await queryClient.ensureQueryData(authMeQueryOptions)
    if (user) {
      store.dispatch(login(user))
    } else {
      store.dispatch(logout())
    }
  } catch {
    // On transient network/5xx errors, keep initialized=false so the next route retries
  }

  return store.getState().auth
}

// Route guard for protected routes (such as /dashboard).
// Checks authentication (and optional role authorization) before rendering.
export async function checkAuth({ context, location }, allowedRoles = []) {
  const auth = await ensureAuthSession(context)
  if (!auth.isAuthenticated || !auth.user) {
    throw redirect({
      to: '/auth',
      search: { redirect: location?.pathname || '/dashboard' },
    })
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(auth.user.role)) {
    throw redirect({ to: '/' })
  }

  return { user: auth.user }
}

// Route guard for guest-only routes (such as /auth):
// redirects already-authenticated users to ?redirect=... or /.
export async function redirectIfAuthenticated({ context, search }) {
  const auth = await ensureAuthSession(context)
  if (auth.isAuthenticated && auth.user) {
    throw redirect({ to: search?.redirect || '/' })
  }
}
