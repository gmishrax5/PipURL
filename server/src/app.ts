import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { checkRedisConnection } from './cache/redisClient.js';
import { env } from './config/env.js';
import { redirectFromShortUrl } from './controllers/shortUrl.controller.js';
import { checkDatabaseConnection } from './db/index.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { redirectRateLimiter } from './middleware/rateLimit.middleware.js';
import authRoutes from './routes/auth.routes.js';
import shortUrlRoutes from './routes/shortUrl.routes.js';
import urlRoutes from './routes/url.routes.js';
import { ForbiddenError } from './utils/errors.js';

const LOCALHOST_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

// Build project-scoped regexes for *.vercel.app origins (allows preview URLs for that exact project only)
export function buildVercelPreviewMatchers(origins: readonly string[]): RegExp[] {
  const matchers: RegExp[] = [];
  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.vercel.app')) {
        const slug = parsed.hostname.slice(0, -'.vercel.app'.length);
        const escapedSlug = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (escapedSlug) {
          matchers.push(new RegExp(`^https:\\/\\/${escapedSlug}-[a-z0-9-]+\\.vercel\\.app$`));
        }
      }
    } catch {
      // Ignore malformed origin strings
    }
  }
  return matchers;
}

// Create and configure the Express application (kept separate from server.ts for clean testing)
export function createApp(): Express {
  const app = express();
  const allowedOrigins = new Set(env.corsOrigins);
  const vercelPreviewMatchers = buildVercelPreviewMatchers(env.corsOrigins);

  // Trust configured proxy hop count (1 for direct proxy; 2-3 behind Nginx + Vercel/Cloudflare)
  if (env.trustProxy !== false) {
    app.set('trust proxy', env.trustProxy === true ? 1 : env.trustProxy);
  }

  // Standard HTTP security headers
  app.use(helmet());

  // Optionally tag responses with replica identifier for load-balancer verification
  if (env.instanceId) {
    const serverId = env.instanceId;
    app.use((_req, res, next) => {
      res.setHeader('X-Server-Id', serverId);
      next();
    });
  }

  // Parse JSON and URL-encoded bodies with safe payload size limits
  app.use(express.json({ limit: '16kb' }));
  app.use(express.urlencoded({ extended: true, limit: '16kb' }));

  // Allow the frontend client to send HttpOnly cookies and API requests
  app.use(
    cors({
      origin: (requestOrigin, callback) => {
        if (!requestOrigin) {
          callback(null, true);
          return;
        }
        const normalizedOrigin = requestOrigin.trim().replace(/\/+$/, '');
        const isLocalDevOrigin =
          env.nodeEnv !== 'production' && LOCALHOST_ORIGIN_REGEX.test(normalizedOrigin);
        if (
          isLocalDevOrigin ||
          allowedOrigins.has(normalizedOrigin) ||
          vercelPreviewMatchers.some((pattern) => pattern.test(normalizedOrigin))
        ) {
          callback(null, true);
          return;
        }
        callback(new ForbiddenError('Origin not allowed by CORS.'));
      },
      credentials: true,
    })
  );

  // Root status endpoint so visiting the deployed backend domain shows clean status JSON
  app.get('/', (_req, res) => {
    res.status(200).json({
      service: 'PipURL API',
      status: 'ok',
      ...(env.instanceId ? { instance: env.instanceId } : {}),
      health: '/api/health',
      ready: '/api/ready',
    });
  });

  // Liveness check (process is up)
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      ...(env.instanceId ? { instance: env.instanceId } : {}),
    });
  });

  // Readiness check (verifies PostgreSQL + configured Redis connectivity for LB health probes)
  app.get('/api/ready', async (_req, res) => {
    try {
      const [, redisStatus] = await Promise.all([
        checkDatabaseConnection(),
        checkRedisConnection(),
      ]);
      res.status(200).json({
        status: 'ready',
        db: 'connected',
        redis: redisStatus,
        ...(env.instanceId ? { instance: env.instanceId } : {}),
      });
    } catch {
      res.status(503).json({ status: 'degraded' });
    }
  });

  // Ignore browser favicon requests so they never hit the /:id redirect route
  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/create', shortUrlRoutes);
  app.use('/api/urls', urlRoutes);

  // Short-link redirect route protected against abusive 404/bot scraping
  app.get('/:id', redirectRateLimiter, redirectFromShortUrl);

  // 404 and centralized error handling (must stay last)
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
