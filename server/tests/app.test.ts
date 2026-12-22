import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { signToken, verifyToken } from '../src/utils/helper.js';

void test('signToken and verifyToken round-trip user id', () => {
  const token = signToken({ id: 'user-123' });
  const payload = verifyToken(token);
  assert.equal(payload.id, 'user-123');
});

void test('Express app handles health, favicon, stale cookies, validation, and 404 routes cleanly', async () => {
  const app = createApp();
  const server = app.listen(0);

  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    assert.deepEqual(await healthRes.json(), { status: 'ok' });

    const faviconRes = await fetch(`${baseUrl}/favicon.ico`);
    assert.equal(faviconRes.status, 204);

    const robotsRes = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robotsRes.status, 404);

    // A stale/invalid accessToken cookie must NOT block anonymous URL creation with 401
    const staleCookieRes = await fetch(`${baseUrl}/api/create/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'accessToken=invalid.jwt.token',
      },
      body: JSON.stringify({ url: 'javascript:alert(1)' }),
    });
    assert.equal(staleCookieRes.status, 400);
    const staleCookieBody = (await staleCookieRes.json()) as {
      success: boolean;
      error: string;
    };
    assert.equal(staleCookieBody.success, false);
    assert.match(staleCookieBody.error, /http/i);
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
    const meUnauthBody = (await meUnauthRes.json()) as { success: boolean; error: string };
    assert.equal(meUnauthBody.success, false);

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

    const deleteUrlUnauthRes = await fetch(`${baseUrl}/api/urls/507f1f77bcf86cd799439011`, {
      method: 'DELETE',
    });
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
