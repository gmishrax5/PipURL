import express from 'express';
import { createShortUrl } from '../controllers/shortUrl.controller.js';
import { optionalAuthMiddleware } from '../middleware/auth.middleware.js';

const router = express.Router();

// The parent app mounts this router at /api/create, making this POST /api/create/.
router.post('/', optionalAuthMiddleware, createShortUrl);

export default router;
