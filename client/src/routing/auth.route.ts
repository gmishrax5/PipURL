import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import {
  redirectIfAuthenticated,
  sanitizeRedirectPath,
  type InternalRedirectTarget,
} from '../utils/authGuards';
import { rootRoute } from './root.route';

export interface AuthSearchParams {
  redirect?: InternalRedirectTarget;
}

// Auth route (/auth) lazy-loaded so the "/" landing chunk stays lightweight.
export const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth',
  validateSearch: (search: Record<string, unknown>): AuthSearchParams => ({
    redirect: sanitizeRedirectPath(search.redirect),
  }),
  beforeLoad: ({ context, search }) => redirectIfAuthenticated({ context, search }),
  component: lazyRouteComponent(() => import('../pages/AuthPage')),
});
