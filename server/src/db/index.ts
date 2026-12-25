import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import * as schema from './schema.js';

// PostgreSQL connection pool tuned for Neon's pooled endpoint
export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 10_000,
});

// Log idle pool client errors rather than crashing the Node process
pool.on('error', (error: Error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message);
});

// Typed Drizzle ORM client bound to our schema
export const db = drizzle(pool, { schema });

// Verify database connectivity (used at startup and by GET /api/ready)
export async function checkDatabaseConnection(): Promise<void> {
  await pool.query('SELECT 1');
}

// Gracefully close all pooled connections during shutdown
export async function closeDatabase(): Promise<void> {
  await pool.end();
}
