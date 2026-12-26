import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from '../src/config/env.js';

void test('parseEnv normalizes APP_URL, parses CORS origins, and accepts COOKIE_SAME_SITE', () => {
  const config = parseEnv({
    NODE_ENV: 'production',
    PORT: '9000',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl?sslmode=require',
    APP_URL: 'https://pip.example.com',
    JWT_SECRET: 'a-strong-production-secret-at-least-32-chars',
    CLIENT_URL: 'https://app.example.com/, https://admin.example.com/',
    COOKIE_SAME_SITE: 'none',
  });

  assert.equal(config.nodeEnv, 'production');
  assert.equal(config.port, 9000);
  assert.equal(config.appUrl, 'https://pip.example.com/');
  assert.equal(config.cookieSameSite, 'none');
  assert.deepEqual(config.corsOrigins, ['https://app.example.com', 'https://admin.example.com']);
});

void test('parseEnv rejects weak JWT_SECRET in production and SameSite=none in development', () => {
  assert.throws(
    () =>
      parseEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'https://pip.example.com',
        JWT_SECRET: 'too-short',
      }),
    /JWT_SECRET must be at least 32 characters in production/
  );

  assert.throws(
    () =>
      parseEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
        COOKIE_SAME_SITE: 'none',
      }),
    /COOKIE_SAME_SITE=none requires NODE_ENV=production/
  );
});

void test('parseEnv rejects invalid DATABASE_URL, APP_URL, PORT, and JWT_EXPIRES_IN', () => {
  assert.throws(
    () =>
      parseEnv({
        DATABASE_URL: 'mongodb://localhost:27017/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
      }),
    /PostgreSQL connection string/
  );

  assert.throws(
    () =>
      parseEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'javascript:alert(1)',
        JWT_SECRET: 'dev-secret',
      }),
    /APP_URL must be a valid http:\/\/ or https:\/\/ URL/
  );

  assert.throws(
    () =>
      parseEnv({
        PORT: '99999',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
      }),
    /PORT/
  );

  assert.throws(
    () =>
      parseEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
        JWT_EXPIRES_IN: 'invalid',
      }),
    /JWT_EXPIRES_IN/
  );
});

void test('parseEnv throws when required variables are missing', () => {
  assert.throws(
    () =>
      parseEnv({
        PORT: '8080',
      }),
    /Invalid environment configuration/
  );
});

void test('parseEnv validates optional REDIS_URL, DB_POOL_MAX, TRUST_PROXY, and INSTANCE_ID', () => {
  const scaled = parseEnv({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
    APP_URL: 'http://localhost:8080/',
    JWT_SECRET: 'a-strong-production-secret-at-least-32-chars',
    REDIS_URL: 'redis://redis:6379',
    DB_POOL_MAX: '5',
    TRUST_PROXY: 'true',
    COOKIE_SECURE: 'false',
    INSTANCE_ID: 'server-1',
  });

  assert.equal(scaled.redisUrl, 'redis://redis:6379');
  assert.equal(scaled.dbPoolMax, 5);
  assert.equal(scaled.trustProxy, true);
  assert.equal(scaled.cookieSecure, false);
  assert.equal(scaled.instanceId, 'server-1');

  const multiHop = parseEnv({
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
    APP_URL: 'https://pipurl.vercel.app/',
    JWT_SECRET: 'dev-secret',
    TRUST_PROXY: '3',
  });
  assert.equal(multiHop.trustProxy, 3);

  assert.throws(
    () =>
      parseEnv({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
        REDIS_URL: 'http://not-redis:6379',
      }),
    /REDIS_URL must start with redis:\/\/ or rediss:\/\//
  );
});
