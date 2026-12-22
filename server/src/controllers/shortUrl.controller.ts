import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  createShortUrl as createShortUrlService,
  deleteUserShortUrl,
  getDestinationUrl,
  listUserShortUrls,
} from '../service/shortUrl.service.js';
import { NotFoundError, UnauthorizedError } from '../utils/errors.js';
import {
  type CreateShortUrlInput,
  shortCodeParamSchema,
} from '../validators/shortUrl.validator.js';

// Handle POST /api/create/: create a short link.
// Anonymous users get a random short code; logged-in users can also supply a custom slug.
export async function createShortUrl(
  req: Request<unknown, unknown, CreateShortUrlInput>,
  res: Response
): Promise<void> {
  const { url, slug } = req.body;
  if (slug && !req.user) {
    throw new UnauthorizedError('Please log in to create a custom slug.');
  }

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

// Handle GET /api/urls: return short links owned by the logged-in user
export async function getMyShortUrls(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  const items = await listUserShortUrls(req.user._id);
  const urls = items.map((item) => ({
    _id: item._id,
    full_url: item.full_url,
    short_code: item.short_url,
    short_url: `${env.appUrl}${item.short_url}`,
    clicks: item.clicks,
    createdAt: item.createdAt,
  }));

  res.status(200).json({ success: true, urls });
}

// Handle DELETE /api/urls/:id: verify ownership and delete the link
export async function deleteMyShortUrl(req: Request<{ id: string }>, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  await deleteUserShortUrl(req.params.id, req.user._id);
  res.status(200).json({ success: true, message: 'Short URL deleted.' });
}
