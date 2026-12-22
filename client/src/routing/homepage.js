import { createRoute } from '@tanstack/react-router'
import HomePage from '../pages/HomePage.jsx'
import { rootRoute } from './routing.js'

// Shortener page route (/) shown as the landing page
export const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: HomePage,
})
