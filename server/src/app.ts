import cors from 'cors';
import express, { type Express } from 'express';
import { env } from './config/env.js';
import { redirectFromShortUrl } from './controllers/shortUrl.controller.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import authRoutes from './routes/auth.routes.js';
import shortUrlRoutes from './routes/shortUrl.routes.js';
import urlRoutes from './routes/url.routes.js';

// Create and configure the Express application (kept separate from server.ts for clean testing)
export function createApp(): Express {
  const app = express();

  // Parse JSON and URL-encoded request bodies
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Allow the frontend client to send cookies and API requests
  app.use(
    cors({
      origin: [...env.corsOrigins],
      credentials: true,
    })
  );

  // Simple health-check endpoint
  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Ignore browser favicon requests so they never hit the /:id redirect route
  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/create', shortUrlRoutes);
  app.use('/api/urls', urlRoutes);

  // Short-link redirect route
  app.get('/:id', redirectFromShortUrl);

  // 404 and centralized error handling (must stay last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
