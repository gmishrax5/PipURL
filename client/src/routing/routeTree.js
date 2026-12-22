import { authRoute } from './auth.route.js'
import { dashboardRoute } from './dashboard.js'
import { homeRoute } from './homepage.js'
import { rootRoute } from './routing.js'

// Combine the root route and all child routes into the single tree passed to createRouter
export const routeTree = rootRoute.addChildren([authRoute, homeRoute, dashboardRoute])
