import assert from 'node:assert/strict';
import test from 'node:test';
import { loginSchema, registerSchema } from '../src/validators/auth.validator.js';
import {
  createShortUrlSchema,
  listUrlsQuerySchema,
  paginationQuerySchema,
  shortCodeParamSchema,
  urlIdParamSchema,
} from '../src/validators/shortUrl.validator.js';

void test('createShortUrlSchema accepts http/https URLs and optional valid slugs', () => {
  const parsed = createShortUrlSchema.parse({
    url: '  https://example.com/path?a=1 ',
    slug: 'my_slug-1',
  });

  assert.equal(parsed.url, 'https://example.com/path?a=1');
  assert.equal(parsed.slug, 'my_slug-1');
});

void test('createShortUrlSchema treats empty/whitespace slug as undefined and rejects unsafe protocols or reserved slugs', () => {
  assert.equal(createShortUrlSchema.parse({ url: 'http://example.com', slug: '' }).slug, undefined);
  assert.equal(
    createShortUrlSchema.parse({ url: 'http://example.com', slug: '   ' }).slug,
    undefined
  );

  assert.throws(() => createShortUrlSchema.parse({ url: 'javascript:alert(1)' }));
  assert.throws(() => createShortUrlSchema.parse({ url: 'https://example.com', slug: 'ab' }));
  assert.throws(() =>
    createShortUrlSchema.parse({ url: 'https://example.com', slug: 'dashboard' })
  );
  assert.throws(() => createShortUrlSchema.parse({ url: 'https://example.com', slug: 'ready' }));
});

void test('shortCodeParamSchema, urlIdParamSchema, and paginationQuerySchema validate inputs', () => {
  assert.equal(shortCodeParamSchema.parse({ id: 'Abc_123-' }).id, 'Abc_123-');
  assert.throws(() => shortCodeParamSchema.parse({ id: 'bad/slug' }));
  assert.throws(() => shortCodeParamSchema.parse({ id: 'robots.txt' }));

  const validUuid = '550e8400-e29b-41d4-a716-446655440000';
  assert.equal(urlIdParamSchema.parse({ id: validUuid }).id, validUuid);
  assert.throws(() => urlIdParamSchema.parse({ id: 'not-a-uuid' }));

  assert.deepEqual(paginationQuerySchema.parse({}), { page: 1, limit: 50 });
  assert.deepEqual(paginationQuerySchema.parse({ page: '2', limit: '10' }), { page: 2, limit: 10 });
  assert.deepEqual(listUrlsQuerySchema.parse({ sort: 'clicks', q: '  gh  ' }), {
    page: 1,
    limit: 50,
    sort: 'clicks',
    q: 'gh',
  });
  assert.throws(() => paginationQuerySchema.parse({ page: '0' }));
  assert.throws(() => paginationQuerySchema.parse({ limit: '500' }));
});

void test('auth schemas normalize email and enforce bcrypt password limits', () => {
  const reg = registerSchema.parse({
    name: '  Alice  ',
    email: '  ALICE@Example.COM ',
    password: 'password123',
  });
  assert.equal(reg.name, 'Alice');
  assert.equal(reg.email, 'alice@example.com');

  assert.throws(() =>
    registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    })
  );

  assert.throws(() =>
    registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'a'.repeat(73),
    })
  );
  assert.throws(() =>
    registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: '🔐'.repeat(19), // 76 UTF-8 bytes
    })
  );

  assert.throws(() =>
    loginSchema.parse({
      email: 'not-an-email',
      password: 'secret',
    })
  );
});
