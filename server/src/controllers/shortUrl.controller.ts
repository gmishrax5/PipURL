import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  createShortUrl as createShortUrlService,
  deleteUserShortUrl,
  getDestinationUrl,
  listUserShortUrls,
} from '../service/shortUrl.service.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../utils/errors.js';
import {
  type CreateShortUrlInput,
  paginationQuerySchema,
  shortCodeParamSchema,
  urlIdParamSchema,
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

  const shortCode = await createShortUrlService(url, req.user?.id ?? null, slug);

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

// Handle GET /api/urls: return paginated short links owned by the logged-in user
export async function getMyShortUrls(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  const { page, limit } = paginationQuerySchema.parse(req.query);
  const result = await listUserShortUrls(req.user.id, page, limit);
  const urls = result.items.map((item) => ({
    id: item.id,
    full_url: item.fullUrl,
    short_code: item.shortCode,
    short_url: `${env.appUrl}${item.shortCode}`,
    clicks: item.clicks,
    createdAt: item.createdAt,
  }));

  res.status(200).json({
    success: true,
    urls,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages: result.totalPages,
    },
  });
}

// Handle DELETE /api/urls/:id: validate UUID, verify ownership, and delete the link
export async function deleteMyShortUrl(req: Request<{ id: string }>, res: Response): Promise<void> {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required.');
  }

  const parsedParams = urlIdParamSchema.safeParse(req.params);
  if (!parsedParams.success) {
    throw new BadRequestError('Invalid URL id.');
  }

  await deleteUserShortUrl(parsedParams.data.id, req.user.id);
  res.status(200).json({ success: true, message: 'Short URL deleted.' });
}
