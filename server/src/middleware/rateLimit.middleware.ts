import { rateLimit } from 'express-rate-limit';

// Rate limit login/register attempts per IP to deter brute-force and signup spam
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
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
  message: {
    success: false,
    error: 'Too many short URL requests. Please try again later.',
  },
});

// Gentle rate limit for visitor tracking endpoints (disable xForwardedForHeader validation so proxied headers don't error in dev/tests)
export const visitorRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Too many visitor counter requests. Please try again later.',
  },
});

// Protect short-link redirects against high-volume 404 bot scanning
export const redirectRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: {
    success: false,
    error: 'Too many redirect requests. Please slow down.',
  },
});
