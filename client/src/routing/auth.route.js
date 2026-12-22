import { createRoute } from '@tanstack/react-router'
import AuthPage from '../pages/AuthPage.jsx'
import { redirectIfAuthenticated } from '../utils/helper.js'
import { rootRoute } from './routing.js'

// Auth route (/auth) that renders the Login / Register page.
// Redirects already-signed-in users away and validates optional ?redirect=/... paths.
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
  beforeLoad: redirectIfAuthenticated,
  component: AuthPage,
})
