import { createRootRouteWithContext } from '@tanstack/react-router';
import RootLayout from '../RootLayout';
import type { RouterContext } from '../types';
import { ensureAuthSession } from '../utils/authGuards';

// Hydrate Redux + TanStack Query session non-blockingly so "/" renders at 0ms;
// /auth and /dashboard still enforce awaited auth checks in their own route guards.
export const rootRoute = createRootRouteWithContext<RouterContext>()({
  beforeLoad: ({ context }) => {
    void ensureAuthSession(context);
  },
  component: RootLayout,
});
