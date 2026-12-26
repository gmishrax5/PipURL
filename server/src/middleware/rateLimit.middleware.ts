import { rateLimit, type Store } from 'express-rate-limit';
import { type RedisReply, RedisStore } from 'rate-limit-redis';
import { getRedisClient } from '../cache/redisClient.js';
import { env } from '../config/env.js';

// Build a Redis-backed rate-limit store when REDIS_URL is configured so limits apply globally across replicas
function createRateLimitStore(prefix: string): Store | undefined {
  if (!env.redisUrl) return undefined;

  return new RedisStore({
    prefix,
    sendCommand: (...args: string[]) => {
      const client = getRedisClient();
      if (!client) {
        return Promise.reject(new Error('Redis client unavailable'));
      }
      const [command, ...rest] = args;
      if (!command) {
        return Promise.reject(new Error('Redis command missing'));
      }
      return client.call(command, ...rest) as Promise<RedisReply>;
    },
  });
}

const authStore = createRateLimitStore('pipurl:rl:auth:');
const createUrlStore = createRateLimitStore('pipurl:rl:create:');
const redirectStore = createRateLimitStore('pipurl:rl:redirect:');

// Rate limit login/register attempts per IP to deter brute-force and signup spam
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  passOnStoreError: true,
  ...(authStore ? { store: authStore } : {}),
  message: {
    success: false,
    error: 'Too many authentication attempts. Please try again later.',
  },
});

// Rate limit short URL creation per IP to prevent abuse
export const createUrlRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  passOnStoreError: true,
  ...(createUrlStore ? { store: createUrlStore } : {}),
  message: {
    success: false,
    error: 'Too many short URL requests. Please try again later.',
  },
});

// Protect short-link redirects against high-volume 404 bot scanning
export const redirectRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  passOnStoreError: true,
  validate: { xForwardedForHeader: false },
  ...(redirectStore ? { store: redirectStore } : {}),
  message: {
    success: false,
    error: 'Too many redirect requests. Please slow down.',
  },
});
