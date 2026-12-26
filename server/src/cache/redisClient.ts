import { Redis } from 'ioredis';
import { env } from '../config/env.js';

let redisClient: Redis | null = null;
let lastErrorLoggedAt = 0;

// Lazily instantiate shared ioredis client only when REDIS_URL is configured
export function getRedisClient(): Redis | null {
  if (!env.redisUrl) return null;
  if (redisClient) return redisClient;

  redisClient = new Redis(env.redisUrl, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy: (attempt) => Math.min(attempt * 200, 2_000),
  });

  redisClient.on('error', (error: Error) => {
    const now = Date.now();
    if (now - lastErrorLoggedAt > 10_000) {
      lastErrorLoggedAt = now;
      console.error('Redis client error:', error.message);
    }
  });

  return redisClient;
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  if (!client) return;

  if (client.status === 'wait') {
    await client.connect();
  }
  await client.ping();
}

export async function checkRedisConnection(): Promise<'connected' | 'disabled'> {
  const client = getRedisClient();
  if (!client) return 'disabled';
  await client.ping();
  return 'connected';
}

export async function closeRedis(): Promise<void> {
  if (!redisClient) return;
  const client = redisClient;
  redisClient = null;
  if (client.status !== 'end') {
    await client.quit();
  }
}
