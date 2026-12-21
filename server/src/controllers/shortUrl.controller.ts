import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  createShortUrl as createShortUrlService,
  getDestinationUrl,
} from '../service/shortUrl.service.js';
import { NotFoundError } from '../utils/errors.js';
import {
  type CreateShortUrlInput,
  shortCodeParamSchema,
} from '../validators/shortUrl.validator.js';

// Handle POST /api/create/: create a short link (for anonymous or logged-in users)
export async function createShortUrl(
  req: Request<unknown, unknown, CreateShortUrlInput>,
  res: Response
): Promise<void> {
  const { url, slug } = req.body;
  const shortCode = await createShortUrlService(url, req.user?._id ?? null, slug);

  res.status(201).json({ shortUrl: `${env.appUrl}${shortCode}` });
}

// Handle GET /:id: treat invalid code formats as 404, count the click, and redirect
export async function redirectFromShortUrl(req: Request, res: Response): Promise<void> {
  const parsedParams = shortCodeParamSchema.safeParse(req.params);
  if (!parsedParams.success) {
    throw new NotFoundError('Short URL not found.');
  }

  const destinationUrl = await getDestinationUrl(parsedParams.data.id);
  res.redirect(302, destinationUrl);
}
