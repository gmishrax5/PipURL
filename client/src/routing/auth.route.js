import { createRoute, redirect } from '@tanstack/react-router'
import AuthPage from '../pages/AuthPage.jsx'
import { rootRoute } from './routing.js'

// Auth route (/auth) that renders the Login / Register page.
// Accepts an optional relative ?redirect=/... search param and redirects users away if already logged in.
export const authRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth',
  validateSearch: (search) => ({
    redirect:
      typeof search.redirect === 'string' &&
      search.redirect.startsWith('/') &&
      !search.redirect.startsWith('//')
        ? search.redirect
        : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.user) {
      throw redirect({ to: search.redirect || '/' })
    }
  },
  component: AuthPage,
})
