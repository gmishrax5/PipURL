import { createRoute } from '@tanstack/react-router';
import HomePage from '../pages/HomePage';
import { rootRoute } from './root.route';

// Shortener page route (/) shown as the landing page
export const homeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: HomePage,
});
