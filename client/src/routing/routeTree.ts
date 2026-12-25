import { authRoute } from './auth.route';
import { dashboardRoute } from './dashboard.route';
import { homeRoute } from './home.route';
import { rootRoute } from './root.route';

// Combine the root route and all child routes into the single tree passed to createRouter
export const routeTree = rootRoute.addChildren([authRoute, homeRoute, dashboardRoute]);
