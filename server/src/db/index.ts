import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import * as schema from './schema.js';

// PostgreSQL connection pool tuned for Neon's pooled endpoint
export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: env.dbPoolMax,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 15_000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10_000,
});

// Log idle pool client errors rather than crashing the Node process
pool.on('error', (error: Error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

// Typed Drizzle ORM client bound to our schema
export const db = drizzle(pool, { schema });

// Verify database connectivity (used by GET /api/ready and startup checks)
export async function checkDatabaseConnection(): Promise<void> {
  await pool.query('SELECT 1');
}

// Retry initial startup connection briefly so Neon serverless cold wakes succeed smoothly
export async function connectDatabaseWithRetry(attempts = 3, delayMs = 1500): Promise<void> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      await checkDatabaseConnection();
      return;
    } catch (error) {
      if (attempt === attempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

// Gracefully close all pooled connections during shutdown
export async function closeDatabase(): Promise<void> {
  await pool.end();
}
