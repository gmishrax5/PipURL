import { createRoute, redirect } from '@tanstack/react-router';
import { ApiError } from '../api/apiClient';
import DashboardPage from '../pages/DashboardPage';
import { authQueryKeys } from '../queries/auth.queries';
import { myUrlsQueryOptions, urlQueryKeys } from '../queries/url.queries';
import { logout } from '../store/authSlice';
import { checkAuth } from '../utils/authGuards';
import { rootRoute } from './root.route';

// Protected dashboard route (/dashboard):
// beforeLoad enforces auth via checkAuth; loader preloads the user's URLs via TanStack Query.
export const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  beforeLoad: ({ context, location }) => checkAuth({ context, location }),
  loader: async ({ context }) => {
    try {
      return await context.queryClient.ensureQueryData(myUrlsQueryOptions(1));
    } catch (error) {
      // If the session cookie expired mid-tab, reset Redux + cache and redirect to login
      if (error instanceof ApiError && error.status === 401) {
        context.store.dispatch(logout());
        context.queryClient.setQueryData(authQueryKeys.me, null);
        context.queryClient.removeQueries({ queryKey: urlQueryKeys.all });
        throw redirect({
          to: '/auth',
          search: { redirect: '/dashboard' },
        });
      }
      throw error;
    }
  },
  component: DashboardPage,
});
