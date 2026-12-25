import type { Server } from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDatabaseConnection, closeDatabase } from './db/index.js';

// Verify PostgreSQL connectivity first, then start the HTTP server with graceful shutdown
async function startServer(): Promise<void> {
  await checkDatabaseConnection();
  console.log('PostgreSQL connected');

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

      closeDatabase()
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
