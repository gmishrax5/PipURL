import { createRootRouteWithContext } from '@tanstack/react-router';
import RootLayout from '../RootLayout';
import type { RouterContext } from '../types';
import { ensureAuthSession } from '../utils/authGuards';

// Root route hydrates Redux + TanStack Query session once via GET /api/auth/me
// on initial load/refresh so authenticated sessions persist cleanly.
export const rootRoute = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async ({ context }) => {
    const auth = await ensureAuthSession(context);
    return { user: auth.user };
  },
  component: RootLayout,
});
