import { redirect } from '@tanstack/react-router';
import { authMeQueryOptions } from '../queries/auth.queries';
import { login, logout, type AuthState } from '../store/authSlice';
import type { RouterContext, User } from '../types';

// Keep redirects limited to safe same-origin relative paths
export function sanitizeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  return value.startsWith('/') && !value.startsWith('//') ? value : undefined;
}

// Hydrate Redux auth state using TanStack Query's cached GET /api/auth/me query.
// Keeps sessions persistent across reloads while preventing redundant /me network calls.
export async function ensureAuthSession({ store, queryClient }: RouterContext): Promise<AuthState> {
  const auth = store.getState().auth;
  if (auth.initialized) {
    return auth;
  }

  try {
    const user = await queryClient.ensureQueryData(authMeQueryOptions);
    if (user) {
      store.dispatch(login(user));
    } else {
      store.dispatch(logout());
    }
  } catch {
    // On transient network/5xx errors, keep initialized=false so the next route retries
  }

  return store.getState().auth;
}

// Route guard for protected routes (such as /dashboard).
// Redirects unauthenticated visitors to /auth while preserving where they wanted to go.
export async function checkAuth({
  context,
  location,
}: {
  context: RouterContext;
  location: { pathname: string };
}): Promise<{ user: User }> {
  const auth = await ensureAuthSession(context);
  if (!auth.isAuthenticated || !auth.user) {
    throw redirect({
      to: '/auth',
      search: { redirect: sanitizeRedirectPath(location.pathname) ?? '/dashboard' },
    });
  }

  return { user: auth.user };
}

// Route guard for guest-only routes (such as /auth):
// redirects already-authenticated users to ?redirect=... or /.
export async function redirectIfAuthenticated({
  context,
  search,
}: {
  context: RouterContext;
  search: { redirect?: string };
}): Promise<void> {
  const auth = await ensureAuthSession(context);
  if (auth.isAuthenticated && auth.user) {
    const target = sanitizeRedirectPath(search.redirect);
    if (target) {
      throw redirect({ href: target });
    }
    throw redirect({ to: '/' });
  }
}
