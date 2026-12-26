import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import {
  evictRedirectCache,
  flushClickBuffer,
  getCachedRedirectUrl,
  hasPendingClickIncrements,
  isKnownMissingShortCode,
  markMissingShortCode,
  recordRedirectClick,
  runSingleflightLookup,
  setRedirectCache,
} from '../cache/redirectCache.js';
import { db, pool } from '../db/index.js';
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

export interface UserUrlsSummary {
  readonly totalLinks: number;
  readonly totalClicks: number;
  readonly topLink: UserShortUrlRecord | null;
}

export interface PaginatedShortUrls {
  readonly items: UserShortUrlRecord[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
  readonly summary: UserUrlsSummary;
}

export type ListUrlsSortMode = 'newest' | 'clicks';

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function validateHttpDestination(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new NotFoundError('Short URL not found.');
    }
    return parsed.href;
  } catch {
    throw new NotFoundError('Short URL not found.');
  }
}

// Create a short URL in a single INSERT query and warm the redirect cache immediately
export async function createShortUrl(
  fullUrl: string,
  userId?: string | null,
  slug?: string
): Promise<string> {
  if (slug) {
    try {
      await db.insert(shortUrls).values({
        fullUrl,
        shortCode: slug,
        userId: userId ?? null,
      });
      setRedirectCache(slug, fullUrl);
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
      setRedirectCache(shortCode, fullUrl);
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

// Resolve shortCode through L1 LRU cache + negative miss cache + singleflight DB read,
// queuing click increments in memory for batched background flushing (zero DB row-lock in hot path).
export async function getDestinationUrl(shortCode: string): Promise<string> {
  const cachedUrl = getCachedRedirectUrl(shortCode);
  if (cachedUrl !== undefined) {
    const safeUrl = validateHttpDestination(cachedUrl);
    recordRedirectClick(shortCode);
    return safeUrl;
  }

  if (isKnownMissingShortCode(shortCode)) {
    throw new NotFoundError('Short URL not found.');
  }

  const resolvedUrl = await runSingleflightLookup(shortCode, async () => {
    const [record] = await db
      .select({ fullUrl: shortUrls.fullUrl })
      .from(shortUrls)
      .where(eq(shortUrls.shortCode, shortCode))
      .limit(1);

    if (!record) {
      markMissingShortCode(shortCode);
      return null;
    }

    setRedirectCache(shortCode, record.fullUrl);
    return record.fullUrl;
  });

  if (!resolvedUrl) {
    throw new NotFoundError('Short URL not found.');
  }

  const safeUrl = validateHttpDestination(resolvedUrl);
  recordRedirectClick(shortCode);
  return safeUrl;
}

// Fetch filtered, sorted, paginated short URLs plus true account-wide totals
export async function listUserShortUrls(
  userId: string,
  page: number,
  limit: number,
  sort: ListUrlsSortMode = 'newest',
  search = ''
): Promise<PaginatedShortUrls> {
  // Flush pending buffered clicks only if non-empty so dashboard stats and sort-by-clicks are 100% live
  if (hasPendingClickIncrements()) {
    await flushClickBuffer().catch(() => undefined);
  }

  const offset = (page - 1) * limit;
  const baseWhere = eq(shortUrls.userId, userId);
  const trimmedSearch = search.trim();
  const filteredWhere = trimmedSearch
    ? and(
        baseWhere,
        or(
          ilike(shortUrls.shortCode, `%${escapeLikePattern(trimmedSearch)}%`),
          ilike(shortUrls.fullUrl, `%${escapeLikePattern(trimmedSearch)}%`)
        )
      )
    : baseWhere;

  const orderClauses =
    sort === 'clicks'
      ? [desc(shortUrls.clicks), desc(shortUrls.createdAt)]
      : [desc(shortUrls.createdAt)];

  const [items, countRows, summaryRows, topRows] = await Promise.all([
    db
      .select({
        id: shortUrls.id,
        fullUrl: shortUrls.fullUrl,
        shortCode: shortUrls.shortCode,
        clicks: shortUrls.clicks,
        createdAt: shortUrls.createdAt,
      })
      .from(shortUrls)
      .where(filteredWhere)
      .orderBy(...orderClauses)
      .limit(limit)
      .offset(offset),
    db.select({ total: count() }).from(shortUrls).where(filteredWhere),
    db
      .select({
        totalLinks: count(),
        totalClicks: sql<number>`COALESCE(SUM(${shortUrls.clicks}), 0)::int`,
      })
      .from(shortUrls)
      .where(baseWhere),
    db
      .select({
        id: shortUrls.id,
        fullUrl: shortUrls.fullUrl,
        shortCode: shortUrls.shortCode,
        clicks: shortUrls.clicks,
        createdAt: shortUrls.createdAt,
      })
      .from(shortUrls)
      .where(baseWhere)
      .orderBy(desc(shortUrls.clicks), desc(shortUrls.createdAt))
      .limit(1),
  ]);

  const total = Number(countRows[0]?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const summary: UserUrlsSummary = {
    totalLinks: Number(summaryRows[0]?.totalLinks ?? 0),
    totalClicks: Number(summaryRows[0]?.totalClicks ?? 0),
    topLink: topRows[0] ?? null,
  };

  return { items, total, page, limit, totalPages, summary };
}

// Atomically verify ownership and delete a short URL in a single SQL CTE round-trip
export async function deleteUserShortUrl(urlId: string, userId: string): Promise<void> {
  const result = await pool.query<{ existed: boolean; deleted_code: string | null }>(
    `WITH target AS (
       SELECT id, user_id, short_code
       FROM short_urls
       WHERE id = $1::uuid
     ),
     deleted AS (
       DELETE FROM short_urls
       WHERE id = $1::uuid AND user_id = $2::uuid
       RETURNING short_code
     )
     SELECT
       EXISTS(SELECT 1 FROM target) AS existed,
       (SELECT short_code FROM deleted) AS deleted_code`,
    [urlId, userId]
  );

  const row = result.rows[0];
  if (!row || !row.existed) {
    throw new NotFoundError('Short URL not found.');
  }

  if (!row.deleted_code) {
    throw new ForbiddenError('You do not have permission to delete this short URL.');
  }

  evictRedirectCache(row.deleted_code);
}
