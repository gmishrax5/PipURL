import { Router } from 'express';
import { deleteMyShortUrl, getMyShortUrls } from '../controllers/shortUrl.controller.js';
import { requireAuthMiddleware } from '../middleware/auth.middleware.js';

const router = Router();

// Protected user URL management routes mounted at /api/urls
router.use(requireAuthMiddleware);
router.get('/', getMyShortUrls);
router.delete('/:id', deleteMyShortUrl);

export default router;
