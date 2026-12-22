import { createRoute, redirect } from '@tanstack/react-router'
import DashboardPage from '../pages/DashboardPage.jsx'
import { rootRoute } from './routing.js'

// Protected dashboard route (/dashboard).
// Reuses { user } loaded by rootRoute.beforeLoad and redirects guests to /auth.
export const dashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/dashboard',
  beforeLoad: ({ context }) => {
    if (!context.user) {
      throw redirect({
        to: '/auth',
        search: { redirect: '/dashboard' },
      })
    }

    return { user: context.user }
  },
  component: DashboardPage,
})
