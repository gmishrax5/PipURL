import type { Server } from 'node:http';
import { createApp } from './app.js';
import { startClickFlushLoop, stopAndFlushClickBuffer } from './cache/redirectCache.js';
import { env } from './config/env.js';
import { closeDatabase, connectDatabaseWithRetry } from './db/index.js';
import { refreshVisitorCount } from './service/visitor.service.js';
import { closePasswordPool } from './utils/passwordPool.js';

function warnOnCrossSiteCookieMismatch(): void {
  if (env.nodeEnv !== 'production' || env.cookieSameSite === 'none') return;

  const appHost = new URL(env.appUrl).hostname;
  const hasDifferentClientHost = env.corsOrigins.some((origin) => {
    try {
      return new URL(origin).hostname !== appHost;
    } catch {
      return false;
    }
  });

  if (hasDifferentClientHost) {
    console.warn(
      'Warning: CLIENT_URL and APP_URL use different hosts; set COOKIE_SAME_SITE=none if cross-origin cookies are blocked.'
    );
  }
}

// Verify PostgreSQL connectivity first, then start the HTTP server with click batching & graceful shutdown
async function startServer(): Promise<void> {
  warnOnCrossSiteCookieMismatch();
  await connectDatabaseWithRetry();
  console.log('PostgreSQL connected');
  void refreshVisitorCount();
  startClickFlushLoop();

  const app = createApp();
  const server: Server = app.listen(env.port, () => {
    console.log(`Server is running on port ${env.port} (${env.nodeEnv})`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string): void => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}. Shutting down gracefully...`);

    const forceExitTimer = setTimeout(() => {
      console.error('Graceful shutdown timed out. Forcing exit.');
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref();

    server.close((closeError) => {
      if (closeError) {
        console.error('Error closing HTTP server:', closeError.message);
      }

      Promise.allSettled([stopAndFlushClickBuffer(), closePasswordPool()])
        .then(() => closeDatabase())
        .then(() => {
          clearTimeout(forceExitTimer);
          process.exit(closeError ? 1 : 0);
        })
        .catch((dbError: unknown) => {
          const message = dbError instanceof Error ? dbError.message : String(dbError);
          console.error('Error closing database pool:', message);
          process.exit(1);
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to start server: ${message}`);
  process.exit(1);
});
