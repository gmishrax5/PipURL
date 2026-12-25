import { Router } from 'express';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from '../controllers/auth.controller.js';
import { requireAuthMiddleware } from '../middleware/auth.middleware.js';
import { authRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { loginSchema, registerSchema } from '../validators/auth.validator.js';

const router = Router();

// Auth routes mounted under /api/auth
router.post('/register', authRateLimiter, validateBody(registerSchema), registerUser);
router.post('/login', authRateLimiter, validateBody(loginSchema), loginUser);
router.post('/logout', logoutUser);
router.get('/me', requireAuthMiddleware, getCurrentUser);

export default router;
