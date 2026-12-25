import { count, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.js';
import { shortUrls } from '../db/schema.js';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  isUniqueViolation,
  NotFoundError,
} from '../utils/errors.js';
import { generateShortCode } from '../utils/helper.js';

const MAX_CODE_GENERATION_ATTEMPTS = 5;

export interface UserShortUrlRecord {
  readonly id: string;
  readonly fullUrl: string;
  readonly shortCode: string;
  readonly clicks: number;
  readonly createdAt: Date;
}

export interface PaginatedShortUrls {
  readonly items: UserShortUrlRecord[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

// Generate a unique random short code (retrying on rare collisions) or save a custom slug
export async function createShortUrl(
  fullUrl: string,
  userId?: string | null,
  slug?: string
): Promise<string> {
  if (slug) {
    const [existing] = await db
      .select({ id: shortUrls.id })
      .from(shortUrls)
      .where(eq(shortUrls.shortCode, slug))
      .limit(1);

    if (existing) {
      throw new ConflictError('Custom slug already exists.');
    }

    try {
      await db.insert(shortUrls).values({
        fullUrl,
        shortCode: slug,
        userId: userId ?? null,
      });
      return slug;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('Custom slug already exists.');
      }
      throw error;
    }
  }

  for (let attempt = 0; attempt < MAX_CODE_GENERATION_ATTEMPTS; attempt++) {
    const shortCode = generateShortCode();
    try {
      await db.insert(shortUrls).values({
        fullUrl,
        shortCode,
        userId: userId ?? null,
      });
      return shortCode;
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        continue;
      }
      throw error;
    }
  }

  throw new AppError('Could not generate a unique short URL. Please try again.', 500);
}

// Atomically increment clicks and return the destination URL for redirect
export async function getDestinationUrl(shortCode: string): Promise<string> {
  const [record] = await db
    .update(shortUrls)
    .set({
      clicks: sql`${shortUrls.clicks} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(shortUrls.shortCode, shortCode))
    .returning({ fullUrl: shortUrls.fullUrl });

  if (!record) {
    throw new NotFoundError('Short URL not found.');
  }

  // Defense-in-depth: ensure stored redirect targets always use http or https
  try {
    const parsed = new URL(record.fullUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new NotFoundError('Short URL not found.');
    }
  } catch {
    throw new NotFoundError('Short URL not found.');
  }

  return record.fullUrl;
}

// Fetch paginated short URLs owned by the authenticated user (newest first)
export async function listUserShortUrls(
  userId: string,
  page: number,
  limit: number
): Promise<PaginatedShortUrls> {
  const offset = (page - 1) * limit;

  const [items, countRows] = await Promise.all([
    db
      .select({
        id: shortUrls.id,
        fullUrl: shortUrls.fullUrl,
        shortCode: shortUrls.shortCode,
        clicks: shortUrls.clicks,
        createdAt: shortUrls.createdAt,
      })
      .from(shortUrls)
      .where(eq(shortUrls.userId, userId))
      .orderBy(desc(shortUrls.createdAt))
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(shortUrls).where(eq(shortUrls.userId, userId)),
  ]);

  const total = Number(countRows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));

  return { items, total, page, limit, totalPages };
}

// Delete a short URL only if it belongs to the authenticated user (403 otherwise)
export async function deleteUserShortUrl(urlId: string, userId: string): Promise<void> {
  const [record] = await db
    .select({ id: shortUrls.id, userId: shortUrls.userId })
    .from(shortUrls)
    .where(eq(shortUrls.id, urlId))
    .limit(1);

  if (!record) {
    throw new NotFoundError('Short URL not found.');
  }

  if (!record.userId || record.userId !== userId) {
    throw new ForbiddenError('You do not have permission to delete this short URL.');
  }

  await db.delete(shortUrls).where(eq(shortUrls.id, urlId));
}
