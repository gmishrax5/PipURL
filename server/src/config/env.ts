import dotenv from 'dotenv';
import type { CookieOptions } from 'express';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Load variables from server/.env without overriding container/CLI environment variables
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const DEFAULT_CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

const postgresUrlSchema = z
  .string()
  .trim()
  .refine(
    (value) => value.startsWith('postgres://') || value.startsWith('postgresql://'),
    'Must be a valid PostgreSQL connection string (postgres:// or postgresql://)'
  );

const optionalRedisUrlSchema = z
  .string()
  .trim()
  .transform((value) => value || undefined)
  .refine(
    (value) => value === undefined || value.startsWith('redis://') || value.startsWith('rediss://'),
    'REDIS_URL must start with redis:// or rediss://'
  )
  .optional();

function parseTrustProxy(value: string | undefined, defaultValue: boolean): boolean | number {
  if (value === undefined) return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false' || normalized === '0') return false;
  if (/^\d+$/.test(normalized)) {
    const hops = Number(normalized);
    if (hops >= 1 && hops <= 10) return hops;
  }
  return defaultValue;
}

function parseBooleanFlag(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined) return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1') return true;
  if (normalized === 'false' || normalized === '0') return false;
  return defaultValue;
}

// Validate environment variables at startup so misconfiguration fails fast
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    DATABASE_URL: postgresUrlSchema,
    DIRECT_URL: postgresUrlSchema.optional(),
    REDIS_URL: optionalRedisUrlSchema,
    DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    APP_URL: z
      .url({ protocol: /^https?$/, error: 'APP_URL must be a valid http:// or https:// URL' })
      .transform((value) => (value.endsWith('/') ? value : `${value}/`)),
    JWT_SECRET: z.string().trim().min(1, 'JWT_SECRET is required'),
    JWT_EXPIRES_IN: z
      .string()
      .trim()
      .regex(/^\d+[smhd]?$/, 'JWT_EXPIRES_IN must be a duration like 7d, 24h, or 3600')
      .default('7d'),
    CLIENT_URL: z.string().optional(),
    COOKIE_SAME_SITE: z.enum(['lax', 'none', 'strict']).default('lax'),
    COOKIE_SECURE: z.string().optional(),
    TRUST_PROXY: z.string().optional(),
    INSTANCE_ID: z
      .string()
      .trim()
      .transform((value) => value || undefined)
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_SECRET'],
        message: 'JWT_SECRET must be at least 32 characters in production',
      });
    }
    const isSecureCookie = parseBooleanFlag(data.COOKIE_SECURE, data.NODE_ENV === 'production');
    if (data.COOKIE_SAME_SITE === 'none' && (!isSecureCookie || data.NODE_ENV !== 'production')) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none requires NODE_ENV=production (HTTPS Secure cookies)',
      });
    }
  });

// Parse and normalize raw env vars into a clean typed config object
export function parseEnv(rawEnv: Record<string, string | undefined>) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const data = parsed.data;
  const parsedOrigins = data.CLIENT_URL
    ? data.CLIENT_URL.split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : [];

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    databaseUrl: data.DATABASE_URL,
    directUrl: data.DIRECT_URL,
    redisUrl: data.REDIS_URL,
    dbPoolMax: data.DB_POOL_MAX,
    appUrl: data.APP_URL,
    jwtSecret: data.JWT_SECRET,
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    corsOrigins: parsedOrigins.length > 0 ? parsedOrigins : DEFAULT_CORS_ORIGINS,
    cookieSameSite: data.COOKIE_SAME_SITE,
    cookieSecure: parseBooleanFlag(data.COOKIE_SECURE, data.NODE_ENV === 'production'),
    trustProxy: parseTrustProxy(data.TRUST_PROXY, data.NODE_ENV === 'production'),
    instanceId: data.INSTANCE_ID,
  };
}

export const env = parseEnv(process.env);

export const AUTH_COOKIE_NAME = 'accessToken';

// Cookie settings used when storing the JWT token after login
export const cookiesOptions: CookieOptions = {
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  path: '/',
  maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
};
