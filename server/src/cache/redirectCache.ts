import crypto from 'node:crypto';
import { pool } from '../db/index.js';
import { getRedisClient } from './redisClient.js';

const MAX_POSITIVE_ENTRIES = 10_000;
const POSITIVE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const POSITIVE_TTL_SECONDS = 3600; // 1 hour in Redis (LFU-evictable under volatile-lfu)
const MAX_MISS_ENTRIES = 5_000;
const MISS_TTL_MS = 30_000; // 30 seconds
const MISS_TTL_SECONDS = 30;
const CLICK_FLUSH_INTERVAL_MS = 3_000;
const FLUSH_LOCK_TTL_MS = 2_500;

const URL_KEY_PREFIX = 'pipurl:url:';
const MISS_KEY_PREFIX = 'pipurl:miss:';
const CLICKS_HASH_KEY = 'pipurl:clicks';
const FLUSH_LOCK_KEY = 'pipurl:lock:click_flush';

// Atomically read and remove all pending click increments inside Redis
const DRAIN_CLICKS_LUA = `
local entries = redis.call('HGETALL', KEYS[1])
if #entries == 0 then
  return {}
end
redis.call('DEL', KEYS[1])
return entries
`;

// Release distributed flush lock only if owned by this server replica
const RELEASE_LOCK_LUA = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`;

interface CacheEntry {
  url: string;
  expiresAt: number;
}

export type RedirectLookupResult =
  | { readonly hit: 'url'; readonly url: string }
  | { readonly hit: 'miss' }
  | { readonly hit: 'cold' };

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

// Local-mode helpers preserved for fast single-node operation & unit tests
export function getCachedRedirectUrl(shortCode: string): string | undefined {
  const entry = positiveCache.get(shortCode);
  if (!entry) return undefined;

  if (Date.now() >= entry.expiresAt) {
    positiveCache.delete(shortCode);
    return undefined;
  }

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

// Unified redirect lookup: uses shared Redis across replicas when available, else local LRU RAM
export async function getRedirectCacheStatus(shortCode: string): Promise<RedirectLookupResult> {
  const redis = getRedisClient();
  if (redis) {
    try {
      const [urlValue, missValue] = await redis.mget(
        `${URL_KEY_PREFIX}${shortCode}`,
        `${MISS_KEY_PREFIX}${shortCode}`
      );
      if (urlValue) return { hit: 'url', url: urlValue };
      if (missValue) return { hit: 'miss' };
      return { hit: 'cold' };
    } catch {
      // Fail open to DB + local fallback if Redis hiccups transiently
    }
  }

  const cachedUrl = getCachedRedirectUrl(shortCode);
  if (cachedUrl !== undefined) {
    return { hit: 'url', url: cachedUrl };
  }
  if (isKnownMissingShortCode(shortCode)) {
    return { hit: 'miss' };
  }
  return { hit: 'cold' };
}

export async function setRedirectCache(shortCode: string, fullUrl: string): Promise<void> {
  missCache.delete(shortCode);
  pruneAndSetPositive(shortCode, fullUrl);

  const redis = getRedisClient();
  if (redis) {
    await redis
      .pipeline()
      .del(`${MISS_KEY_PREFIX}${shortCode}`)
      .set(`${URL_KEY_PREFIX}${shortCode}`, fullUrl, 'EX', POSITIVE_TTL_SECONDS)
      .exec()
      .catch(() => undefined);
  }
}

export async function markMissingShortCode(shortCode: string): Promise<void> {
  positiveCache.delete(shortCode);
  pruneAndSetMiss(shortCode);

  const redis = getRedisClient();
  if (redis) {
    await redis
      .set(`${MISS_KEY_PREFIX}${shortCode}`, '1', 'EX', MISS_TTL_SECONDS)
      .catch(() => undefined);
  }
}

export async function evictRedirectCache(shortCode: string): Promise<void> {
  positiveCache.delete(shortCode);
  pendingClicks.delete(shortCode);
  pruneAndSetMiss(shortCode);

  const redis = getRedisClient();
  if (redis) {
    await redis
      .pipeline()
      .del(`${URL_KEY_PREFIX}${shortCode}`)
      .hdel(CLICKS_HASH_KEY, shortCode)
      .set(`${MISS_KEY_PREFIX}${shortCode}`, '1', 'EX', MISS_TTL_SECONDS)
      .exec()
      .catch(() => undefined);
  }
}

// Coalesces concurrent cold lookups for the exact same shortCode (singleflight per node)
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
  const redis = getRedisClient();
  if (redis) {
    void redis.hincrby(CLICKS_HASH_KEY, shortCode, 1).catch(() => {
      pendingClicks.set(shortCode, (pendingClicks.get(shortCode) ?? 0) + 1);
    });
    return;
  }

  pendingClicks.set(shortCode, (pendingClicks.get(shortCode) ?? 0) + 1);
}

export function hasPendingClickIncrements(): boolean {
  return pendingClicks.size > 0;
}

async function persistBatchedClicks(entries: Array<[string, number]>): Promise<void> {
  if (entries.length === 0) return;
  const codes = entries.map(([code]) => code);
  const deltas = entries.map(([, delta]) => delta);

  await pool.query(
    `UPDATE short_urls AS s
     SET
       clicks = s.clicks + batch.delta,
       updated_at = NOW()
     FROM UNNEST($1::text[], $2::int[]) AS batch(short_code, delta)
     WHERE s.short_code = batch.short_code`,
    [codes, deltas]
  );
}

async function flushLocalClicks(): Promise<void> {
  if (pendingClicks.size === 0) return;

  const entries = Array.from(pendingClicks.entries());
  pendingClicks.clear();

  try {
    await persistBatchedClicks(entries);
  } catch (error) {
    for (const [code, delta] of entries) {
      pendingClicks.set(code, (pendingClicks.get(code) ?? 0) + delta);
    }
    throw error;
  }
}

async function flushDistributedClicks(waitForLock: boolean): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;

  const lockToken = crypto.randomUUID();
  let lockResult = await redis.set(FLUSH_LOCK_KEY, lockToken, 'PX', FLUSH_LOCK_TTL_MS, 'NX');

  if (lockResult !== 'OK' && waitForLock) {
    await new Promise((resolve) => setTimeout(resolve, 60));
    lockResult = await redis.set(FLUSH_LOCK_KEY, lockToken, 'PX', FLUSH_LOCK_TTL_MS, 'NX');
  }

  if (lockResult !== 'OK') return;

  try {
    const raw = (await redis.eval(DRAIN_CLICKS_LUA, 1, CLICKS_HASH_KEY)) as string[];
    const entries: Array<[string, number]> = [];

    for (let i = 0; i + 1 < raw.length; i += 2) {
      const code = raw[i];
      const count = Number(raw[i + 1]);
      if (code && Number.isFinite(count) && count > 0) {
        entries.push([code, count]);
      }
    }

    if (entries.length === 0) return;

    try {
      await persistBatchedClicks(entries);
    } catch (error) {
      const restorePipe = redis.pipeline();
      for (const [code, delta] of entries) {
        restorePipe.hincrby(CLICKS_HASH_KEY, code, delta);
      }
      await restorePipe.exec().catch(() => undefined);
      throw error;
    }
  } finally {
    await redis.eval(RELEASE_LOCK_LUA, 1, FLUSH_LOCK_KEY, lockToken).catch(() => undefined);
  }
}

// Flushes queued clicks (both distributed Redis hash and local fallback buffer) to Neon
export async function flushClickBuffer(options: { waitForLock?: boolean } = {}): Promise<void> {
  if (activeFlush) return activeFlush;

  activeFlush = (async () => {
    await flushLocalClicks();
    if (getRedisClient()) {
      await flushDistributedClicks(Boolean(options.waitForLock));
    }
  })().finally(() => {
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
  await flushClickBuffer({ waitForLock: true });
}
