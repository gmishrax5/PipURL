import { Router } from 'express';
import { getVisitorCount, trackUniqueVisitor } from '../controllers/visitor.controller.js';
import { visitorRateLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// Public unique visitor counter endpoints mounted under /api/visitor
router.get('/', getVisitorCount);
router.post('/', visitorRateLimiter, trackUniqueVisitor);

export default router;
