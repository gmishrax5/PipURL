import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { env } from '../config/env.js';
import { db, pool } from '../db/index.js';
import { siteMetrics, siteVisitors } from '../db/schema.js';

export const VISITOR_METRIC_KEY = 'unique_visitors';
const CACHE_TTL_MS = 15_000;
const MAX_LOCAL_HASHES = 5_000;
const SOFT_WRITE_TIMEOUT_MS = 700;

interface CachedTotal {
  value: number;
  updatedAt: number;
}

const seenVisitorHashes = new Set<string>();
let cachedTotal: CachedTotal | null = null;
let inflightRead: Promise<number | null> | null = null;

// Single-roundtrip atomic PostgreSQL CTE:
// inserts unseen visitor hash once and increments the metric counter only when inserted.
const TRACK_VISITOR_SQL = `
WITH inserted AS (
  INSERT INTO site_visitors (visitor_hash)
  VALUES ($1)
  ON CONFLICT (visitor_hash) DO NOTHING
  RETURNING 1
),
bumped AS (
  INSERT INTO site_metrics (key, value, updated_at)
  VALUES ($2, COALESCE((SELECT COUNT(*)::int FROM inserted), 0), NOW())
  ON CONFLICT (key) DO UPDATE
    SET
      value = site_metrics.value + COALESCE((SELECT COUNT(*)::int FROM inserted), 0),
      updated_at = NOW()
    WHERE EXISTS (SELECT 1 FROM inserted)
  RETURNING value
)
SELECT COALESCE(
  (SELECT value FROM bumped),
  (SELECT value FROM site_metrics WHERE key = $2),
  0
)::int AS count;
`;

export function hashVisitorIdentity(
  ip: string,
  userAgent: string,
  salt = env.visitorHashSalt
): string {
  const normalizedIp = ip.trim() || '127.0.0.1';
  const normalizedUa = userAgent.trim() || 'unknown';
  return crypto.createHash('sha256').update(`${salt}${normalizedIp}:${normalizedUa}`).digest('hex');
}

export function getInMemoryVisitorCount(): { value: number; isStale: boolean } | null {
  if (!cachedTotal) return null;
  return {
    value: cachedTotal.value,
    isStale: Date.now() - cachedTotal.updatedAt >= CACHE_TTL_MS,
  };
}

function updateVisitorCache(value: number): void {
  cachedTotal = { value, updatedAt: Date.now() };
}

function rememberVisitorHash(hash: string): void {
  if (seenVisitorHashes.has(hash)) {
    seenVisitorHashes.delete(hash);
  } else if (seenVisitorHashes.size >= MAX_LOCAL_HASHES) {
    const oldestHash = seenVisitorHashes.keys().next().value;
    if (oldestHash !== undefined) {
      seenVisitorHashes.delete(oldestHash);
    }
  }
  seenVisitorHashes.add(hash);
}

// Preload initial visitor count and recent seen hashes into RAM at server startup
// so GET and repeat POST requests respond in <1ms without hitting Neon.
export async function warmVisitorStore(): Promise<void> {
  try {
    const [count, recentVisitors] = await Promise.all([
      refreshVisitorCount(),
      db
        .select({ visitorHash: siteVisitors.visitorHash })
        .from(siteVisitors)
        .orderBy(desc(siteVisitors.firstSeenAt))
        .limit(MAX_LOCAL_HASHES),
    ]);

    for (let i = recentVisitors.length - 1; i >= 0; i--) {
      const row = recentVisitors[i];
      if (row) rememberVisitorHash(row.visitorHash);
    }

    if (count === null) {
      updateVisitorCache(0);
    }
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`Visitor store warm-up skipped: ${message}`);
  }
}

// Coalesced PostgreSQL read shared across concurrent GET hits and startup pre-warming
export async function refreshVisitorCount(): Promise<number | null> {
  if (inflightRead) return inflightRead;

  inflightRead = (async () => {
    try {
      const [row] = await db
        .select({ value: siteMetrics.value })
        .from(siteMetrics)
        .where(eq(siteMetrics.key, VISITOR_METRIC_KEY))
        .limit(1);

      const count = row?.value ?? 0;
      updateVisitorCache(count);
      return count;
    } catch {
      return cachedTotal?.value ?? null;
    } finally {
      inflightRead = null;
    }
  })();

  return inflightRead;
}

// Serve cached count immediately (triggering background refresh when stale)
export async function getVisitorCount(): Promise<number> {
  const cached = getInMemoryVisitorCount();
  if (cached) {
    if (cached.isStale) {
      void refreshVisitorCount();
    }
    return cached.value;
  }

  const fresh = await refreshVisitorCount();
  if (fresh === null) {
    throw new Error('Failed to load visitor count.');
  }
  return fresh;
}

// Fast-path seen visitors in memory; cap cold Neon POST latency at 700ms when cache is warm
export async function recordUniqueVisitor(visitorHash: string): Promise<number> {
  const cached = getInMemoryVisitorCount();
  if (seenVisitorHashes.has(visitorHash) && cached) {
    if (cached.isStale) {
      void refreshVisitorCount();
    }
    return cached.value;
  }

  const persistPromise = pool
    .query<{ count: number }>(TRACK_VISITOR_SQL, [visitorHash, VISITOR_METRIC_KEY])
    .then((result) => {
      const count = Number(result.rows[0]?.count ?? 0);
      rememberVisitorHash(visitorHash);
      updateVisitorCache(count);
      return count;
    });

  if (!cached) {
    return persistPromise;
  }

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<number>((resolve) => {
    timeoutId = setTimeout(() => {
      // Optimistically bump warm cache while background SQL finishes and reconciles
      rememberVisitorHash(visitorHash);
      const optimistic = (cachedTotal?.value ?? cached.value) + 1;
      updateVisitorCache(optimistic);
      resolve(optimistic);
    }, SOFT_WRITE_TIMEOUT_MS);
    timeoutId.unref();
  });

  // Ensure background write rejections don't crash the process if timeout resolved first
  persistPromise.catch(() => undefined);

  try {
    return await Promise.race([persistPromise, timeoutPromise]);
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}
