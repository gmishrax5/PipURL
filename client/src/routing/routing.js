import { createRootRoute } from '@tanstack/react-router'
import { fetchCurrentUser } from '../../store/slice/authSlice.js'
import RootLayout from '../RootLayout.jsx'

// Root route hydrates Redux auth state once via GET /api/auth/me
// and passes { user } into router context for route guards (auth.route.js, dashboard.js).
export const rootRoute = createRootRoute({
  beforeLoad: async ({ context }) => {
    const { store } = context
    if (!store.getState().auth.initialized) {
      await store.dispatch(fetchCurrentUser())
    }
    return { user: store.getState().auth.user }
  },
  component: RootLayout,
})
