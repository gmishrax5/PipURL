import dotenv from 'dotenv';
import type { CookieOptions } from 'express';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Load variables from server/.env before reading process.env
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const DEFAULT_CORS_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

// Validate environment variables at startup so misconfiguration fails fast
const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(8080),
    MONGO_URI: z.string().trim().min(1, 'MONGO_URI is required'),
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
  })
  .refine((data) => data.NODE_ENV !== 'production' || data.JWT_SECRET.length >= 32, {
    path: ['JWT_SECRET'],
    message: 'JWT_SECRET must be at least 32 characters in production',
  });

// Parse and normalize raw env vars into a clean config object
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
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

  return {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    mongoUri: data.MONGO_URI,
    appUrl: data.APP_URL,
    jwtSecret: data.JWT_SECRET,
    jwtExpiresIn: data.JWT_EXPIRES_IN,
    corsOrigins: parsedOrigins.length > 0 ? parsedOrigins : DEFAULT_CORS_ORIGINS,
  };
}

export const env = parseEnv(process.env);

export const AUTH_COOKIE_NAME = 'accessToken';

// Cookie settings used when storing the JWT token after login or registration
export const cookiesOptions: CookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
};
