import { z } from 'zod';

const SLUG_REGEX = /^[a-zA-Z0-9_-]{3,30}$/;
const SHORT_CODE_PARAM_REGEX = /^[a-zA-Z0-9_-]+$/;
const RESERVED_SLUGS = new Set(['api', 'auth', 'dashboard', 'health', 'ready']);

// Only allow safe http:// or https:// URLs and normalize them with URL.href
const httpUrlSchema = z
  .string({ error: 'URL is required.' })
  .trim()
  .min(1, 'URL is required.')
  .pipe(
    z.url({
      protocol: /^https?$/,
      error: 'Enter a valid URL starting with http:// or https://',
    })
  )
  .transform((value) => new URL(value).href);

// Validation rules for POST /api/create/ (slug is optional; blank/whitespace is ignored)
export const createShortUrlSchema = z.object({
  url: httpUrlSchema,
  slug: z
    .string()
    .trim()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || SLUG_REGEX.test(value), {
      message: 'Custom slug must be 3-30 characters using letters, numbers, "-" or "_".',
    })
    .refine((value) => value === undefined || !RESERVED_SLUGS.has(value.toLowerCase()), {
      message: 'That custom slug is reserved.',
    })
    .optional(),
});

// Validation rules for GET /:id short-code route parameter
export const shortCodeParamSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1, 'Short code is required.')
    .regex(SHORT_CODE_PARAM_REGEX, 'Invalid short code format.'),
});

// Validation rules for DELETE /api/urls/:id UUID parameter
export const urlIdParamSchema = z.object({
  id: z.uuid({ error: 'Invalid URL id.' }),
});

// Validation rules for GET /api/urls pagination query params
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

// Extended dashboard query params supporting server-side sorting and filtering
export const listUrlsQuerySchema = paginationQuerySchema.extend({
  sort: z.enum(['newest', 'clicks']).default('newest'),
  q: z.string().trim().max(120).optional().default(''),
});

export type CreateShortUrlInput = z.infer<typeof createShortUrlSchema>;
export type ShortCodeParamInput = z.infer<typeof shortCodeParamSchema>;
export type PaginationQueryInput = z.infer<typeof paginationQuerySchema>;
export type ListUrlsQueryInput = z.infer<typeof listUrlsQuerySchema>;
