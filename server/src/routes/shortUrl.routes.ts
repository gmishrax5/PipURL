import { Router } from 'express';
import { createShortUrl } from '../controllers/shortUrl.controller.js';
import { optionalAuthMiddleware } from '../middleware/auth.middleware.js';
import { createUrlRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createShortUrlSchema } from '../validators/shortUrl.validator.js';

const router = Router();

// Short-URL creation route mounted at /api/create (works both logged-in and anonymously)
router.post(
  '/',
  createUrlRateLimiter,
  optionalAuthMiddleware,
  validateBody(createShortUrlSchema),
  createShortUrl
);

export default router;
