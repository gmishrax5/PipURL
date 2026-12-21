import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';

// Connect to MongoDB first, then start the HTTP server
async function startServer(): Promise<void> {
  await connectDB();

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`Server is running on port ${env.port} (${env.nodeEnv})`);
  });
}

startServer().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Failed to start server: ${message}`);
  process.exit(1);
});
