import assert from 'node:assert/strict';
import test from 'node:test';
import { loginSchema, registerSchema } from '../src/validators/auth.validator.js';
import {
  createShortUrlSchema,
  shortCodeParamSchema,
} from '../src/validators/shortUrl.validator.js';

void test('createShortUrlSchema accepts http/https URLs and optional valid slugs', () => {
  const parsed = createShortUrlSchema.parse({
    url: '  https://example.com/path?a=1 ',
    slug: 'my_slug-1',
  });

  assert.equal(parsed.url, 'https://example.com/path?a=1');
  assert.equal(parsed.slug, 'my_slug-1');
});

void test('createShortUrlSchema treats empty/whitespace slug as undefined and rejects unsafe protocols', () => {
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
  assert.throws(() =>
    createShortUrlSchema.parse({ url: 'https://example.com', slug: 'dashboard' })
  );
});

void test('shortCodeParamSchema validates code characters', () => {
  assert.equal(shortCodeParamSchema.parse({ id: 'Abc_123-' }).id, 'Abc_123-');
  assert.throws(() => shortCodeParamSchema.parse({ id: 'bad/slug' }));
  assert.throws(() => shortCodeParamSchema.parse({ id: 'robots.txt' }));
});

void test('auth schemas normalize email and enforce bcrypt password limits', () => {
  const reg = registerSchema.parse({
    name: '  Alice  ',
    email: '  ALICE@Example.COM ',
    password: 'password123',
  });
  assert.equal(reg.name, 'Alice');
  assert.equal(reg.email, 'alice@example.com');

  // Minimum length is 8 characters
  assert.throws(() =>
    registerSchema.parse({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'short',
    })
  );

  // Exceeds bcrypt's 72-byte limit (both ASCII and multi-byte UTF-8)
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
      password: '🔐'.repeat(19), // 19 * 4 = 76 bytes
    })
  );

  assert.throws(() =>
    loginSchema.parse({
      email: 'not-an-email',
      password: 'secret',
    })
  );
});
