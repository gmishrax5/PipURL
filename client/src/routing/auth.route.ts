import { createRoute } from '@tanstack/react-router';
import AuthPage from '../pages/AuthPage';
import {
  redirectIfAuthenticated,
  sanitizeRedirectPath,
  type InternalRedirectTarget,
} from '../utils/authGuards';
import { rootRoute } from './root.route';

export interface AuthSearchParams {
  redirect?: InternalRedirectTarget;
}

// Auth route (/auth) that renders the Login / Register page.
// Redirects already-signed-in users away and validates optional ?redirect=/... paths.
export const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth',
  validateSearch: (search: Record<string, unknown>): AuthSearchParams => ({
    redirect: sanitizeRedirectPath(search.redirect),
  }),
  beforeLoad: ({ context, search }) => redirectIfAuthenticated({ context, search }),
  component: AuthPage,
});
