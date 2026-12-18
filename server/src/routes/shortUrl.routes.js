import express from 'express';
import { createShortUrl } from '../controllers/shortUrl.controller.js';

const router = express.Router();

// The parent app mounts this router at /api/create, making this POST /api/create/.
router.post("/", createShortUrl)




export default router;
