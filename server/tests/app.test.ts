import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { buildVercelPreviewMatchers, createApp } from '../src/app.js';
import { signToken, verifyToken } from '../src/utils/helper.js';

void test('buildVercelPreviewMatchers scopes preview URLs strictly to configured project', () => {
  const matchers = buildVercelPreviewMatchers(['https://pip-url.vercel.app']);
  assert.equal(matchers.length, 1);
  assert.equal(
    matchers.some((m) => m.test('https://pip-url-git-main-gmishrax5s-projects.vercel.app')),
    true
  );
  assert.equal(
    matchers.some((m) => m.test('https://other-app.vercel.app')),
    false
  );
  assert.equal(
    matchers.some((m) => m.test('https://pip-url.attacker.vercel.app')),
    false
  );
});

void test('signToken and verifyToken round-trip user id', () => {
  const token = signToken({ id: '550e8400-e29b-41d4-a716-446655440000' });
  const payload = verifyToken(token);
  assert.equal(payload.id, '550e8400-e29b-41d4-a716-446655440000');
});

void test('Express app handles security headers, health, auth guards, validation, and 404 routes', async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const rootRes = await fetch(`${baseUrl}/`);
    assert.equal(rootRes.status, 200);
    assert.deepEqual(await rootRes.json(), {
      service: 'PipURL API',
      status: 'ok',
      health: '/api/health',
      ready: '/api/ready',
    });

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });
    // Helmet adds X-Content-Type-Options: nosniff
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

    const corsDeniedRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://evil.example.com' },
    });
    assert.equal(corsDeniedRes.status, 403);

    const evilVercelRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'https://some-other-app.vercel.app' },
    });
    assert.equal(evilVercelRes.status, 403);

    const localAltPortRes = await fetch(`${baseUrl}/api/health`, {
      headers: { Origin: 'http://localhost:5174' },
    });
    assert.equal(localAltPortRes.status, 200);
    assert.equal(
      localAltPortRes.headers.get('access-control-allow-origin'),
      'http://localhost:5174'
    );

    const faviconRes = await fetch(`${baseUrl}/favicon.ico`);
    assert.equal(faviconRes.status, 204);

    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 404);

    const staleCookieRes = await fetch(`${baseUrl}/api/create/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'accessToken=invalid.jwt.token',
      },
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    });
    assert.equal(staleCookieRes.status, 400);
    assert.match(staleCookieRes.headers.get('set-cookie') ?? '', /accessToken=;/);

    const missingBodyRes = await fetch(`${baseUrl}/api/create/`, { method: 'POST' });
    assert.equal(missingBodyRes.status, 400);
    const missingBodyJson = (await missingBodyRes.json()) as { success: boolean; error: string };
    assert.equal(missingBodyJson.success, false);
    assert.equal(missingBodyJson.error, 'URL is required.');

    const missingAuthFieldsRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad' }),
    });
    assert.equal(missingAuthFieldsRes.status, 400);

    const meUnauthRes = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(meUnauthRes.status, 401);

    const meInvalidRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: 'accessToken=invalid.jwt.token' },
    });
    assert.equal(meInvalidRes.status, 401);
    assert.match(meInvalidRes.headers.get('set-cookie') ?? '', /accessToken=;/);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.get('set-cookie') ?? '', /accessToken=;/);

    const anonSlugRes = await fetch(`${baseUrl}/api/create/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com', slug: 'my-slug' }),
    });
    assert.equal(anonSlugRes.status, 401);

    const myUrlsUnauthRes = await fetch(`${baseUrl}/api/urls`);
    assert.equal(myUrlsUnauthRes.status, 401);

    const deleteUrlUnauthRes = await fetch(
      `${baseUrl}/api/urls/550e8400-e29b-41d4-a716-446655440000`,
      { method: 'DELETE' }
    );
    assert.equal(deleteUrlUnauthRes.status, 401);

    const notFoundRes = await fetch(`${baseUrl}/api/unknown/route`);
    assert.equal(notFoundRes.status, 404);
    const notFoundBody = (await notFoundRes.json()) as { success: boolean; error: string };
    assert.equal(notFoundBody.success, false);
    assert.match(notFoundBody.error, /Route not found/i);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});
