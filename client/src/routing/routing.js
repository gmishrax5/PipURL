import { createRootRoute } from '@tanstack/react-router'
import RootLayout from '../RootLayout.jsx'
import { ensureAuthSession } from '../utils/helper.js'

// Root route hydrates Redux + TanStack Query session once via GET /api/auth/me
// on initial load/refresh so authenticated sessions persist cleanly.
export const rootRoute = createRootRoute({
  beforeLoad: async ({ context }) => {
    const auth = await ensureAuthSession(context)
    return { user: auth.user }
  },
  component: RootLayout,
})
