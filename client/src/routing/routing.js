import { createRootRoute } from '@tanstack/react-router'
import { getCurrentUser } from '../api/user.api.js'
import RootLayout from '../RootLayout.jsx'

// Root route checks the HttpOnly session cookie once via GET /api/auth/me
// and shares { user } with Navbar and all child routes through route context.
export const rootRoute = createRootRoute({
  beforeLoad: async () => {
    const user = await getCurrentUser()
    return { user }
  },
  component: RootLayout,
})
