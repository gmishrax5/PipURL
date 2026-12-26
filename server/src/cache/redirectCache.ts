import { pool } from '../db/index.js';

const MAX_POSITIVE_ENTRIES = 10_000;
const POSITIVE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_MISS_ENTRIES = 5_000;
const MISS_TTL_MS = 30_000; // 30 seconds
const CLICK_FLUSH_INTERVAL_MS = 3_000;

interface CacheEntry {
  url: string;
  expiresAt: number;
}

const positiveCache = new Map<string, CacheEntry>();
const missCache = new Map<string, number>();
const inflightLookups = new Map<string, Promise<string | null>>();
const pendingClicks = new Map<string, number>();

let flushTimer: ReturnType<typeof setInterval> | null = null;
let activeFlush: Promise<void> | null = null;

function pruneAndSetPositive(shortCode: string, url: string): void {
  if (positiveCache.has(shortCode)) {
    positiveCache.delete(shortCode);
  } else if (positiveCache.size >= MAX_POSITIVE_ENTRIES) {
    const oldestKey = positiveCache.keys().next().value;
    if (oldestKey !== undefined) {
      positiveCache.delete(oldestKey);
    }
  }
  positiveCache.set(shortCode, { url, expiresAt: Date.now() + POSITIVE_TTL_MS });
}

function pruneAndSetMiss(shortCode: string): void {
  if (missCache.has(shortCode)) {
    missCache.delete(shortCode);
  } else if (missCache.size >= MAX_MISS_ENTRIES) {
    const oldestKey = missCache.keys().next().value;
    if (oldestKey !== undefined) {
      missCache.delete(oldestKey);
    }
  }
  missCache.set(shortCode, Date.now() + MISS_TTL_MS);
}

// Read cached redirect URL using O(1) Map LRU refresh; returns undefined on cache miss/expiry
export function getCachedRedirectUrl(shortCode: string): string | undefined {
  const entry = positiveCache.get(shortCode);
  if (!entry) return undefined;

  if (Date.now() >= entry.expiresAt) {
    positiveCache.delete(shortCode);
    return undefined;
  }

  // Promote entry to most-recently-used position
  positiveCache.delete(shortCode);
  positiveCache.set(shortCode, entry);
  return entry.url;
}

export function isKnownMissingShortCode(shortCode: string): boolean {
  const expiresAt = missCache.get(shortCode);
  if (expiresAt === undefined) return false;
  if (Date.now() >= expiresAt) {
    missCache.delete(shortCode);
    return false;
  }
  return true;
}

export function setRedirectCache(shortCode: string, fullUrl: string): void {
  missCache.delete(shortCode);
  pruneAndSetPositive(shortCode, fullUrl);
}

export function markMissingShortCode(shortCode: string): void {
  positiveCache.delete(shortCode);
  pruneAndSetMiss(shortCode);
}

export function evictRedirectCache(shortCode: string): void {
  positiveCache.delete(shortCode);
  pendingClicks.delete(shortCode);
  pruneAndSetMiss(shortCode);
}

// Coalesces concurrent cold lookups for the exact same shortCode (singleflight)
export function runSingleflightLookup(
  shortCode: string,
  loader: () => Promise<string | null>
): Promise<string | null> {
  const existing = inflightLookups.get(shortCode);
  if (existing) return existing;

  const promise = loader().finally(() => {
    inflightLookups.delete(shortCode);
  });
  inflightLookups.set(shortCode, promise);
  return promise;
}

export function recordRedirectClick(shortCode: string): void {
  pendingClicks.set(shortCode, (pendingClicks.get(shortCode) ?? 0) + 1);
}

export function hasPendingClickIncrements(): boolean {
  return pendingClicks.size > 0;
}

// Flushes all queued in-memory click increments to PostgreSQL in a single batched UPDATE
export async function flushClickBuffer(): Promise<void> {
  if (activeFlush) return activeFlush;
  if (pendingClicks.size === 0) return;

  const entries = Array.from(pendingClicks.entries());
  pendingClicks.clear();

  const codes = entries.map(([code]) => code);
  const deltas = entries.map(([, delta]) => delta);

  activeFlush = pool
    .query(
      `UPDATE short_urls AS s
       SET
         clicks = s.clicks + batch.delta,
         updated_at = NOW()
       FROM UNNEST($1::text[], $2::int[]) AS batch(short_code, delta)
       WHERE s.short_code = batch.short_code`,
      [codes, deltas]
    )
    .then(() => undefined)
    .catch((error: unknown) => {
      // Restore increments cleanly so transient DB errors never drop recorded clicks
      for (const [code, delta] of entries) {
        pendingClicks.set(code, (pendingClicks.get(code) ?? 0) + delta);
      }
      throw error;
    })
    .finally(() => {
      activeFlush = null;
    });

  return activeFlush;
}

export function startClickFlushLoop(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushClickBuffer().catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error('Click buffer flush failed:', message);
    });
  }, CLICK_FLUSH_INTERVAL_MS);
  flushTimer.unref();
}

export async function stopAndFlushClickBuffer(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushClickBuffer();
}
