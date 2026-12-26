import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evictRedirectCache,
  getCachedRedirectUrl,
  hasPendingClickIncrements,
  isKnownMissingShortCode,
  markMissingShortCode,
  recordRedirectClick,
  runSingleflightLookup,
  setRedirectCache,
} from '../src/cache/redirectCache.js';

void test('redirectCache supports warm hits, negative miss caching, and eviction', async () => {
  const code = 'cache-test-slug';
  const target = 'https://example.com/target';

  assert.equal(getCachedRedirectUrl(code), undefined);
  assert.equal(isKnownMissingShortCode(code), false);

  await markMissingShortCode(code);
  assert.equal(isKnownMissingShortCode(code), true);

  await setRedirectCache(code, target);
  assert.equal(isKnownMissingShortCode(code), false);
  assert.equal(getCachedRedirectUrl(code), target);

  recordRedirectClick(code);
  assert.equal(hasPendingClickIncrements(), true);

  await evictRedirectCache(code);
  assert.equal(getCachedRedirectUrl(code), undefined);
  assert.equal(isKnownMissingShortCode(code), true);
});

void test('runSingleflightLookup coalesces concurrent cold reads into one loader call', async () => {
  let invocations = 0;
  const loader = async () => {
    invocations += 1;
    await new Promise((resolve) => setTimeout(resolve, 15));
    return 'https://example.com/singleflight';
  };

  const results = await Promise.all([
    runSingleflightLookup('sf-slug', loader),
    runSingleflightLookup('sf-slug', loader),
    runSingleflightLookup('sf-slug', loader),
  ]);

  assert.equal(invocations, 1);
  assert.deepEqual(results, [
    'https://example.com/singleflight',
    'https://example.com/singleflight',
    'https://example.com/singleflight',
  ]);
});
