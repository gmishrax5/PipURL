import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEnv } from '../src/config/env.js';

void test('parseEnv normalizes APP_URL and parses CORS origins', () => {
  const config = parseEnv({
    NODE_ENV: 'production',
    PORT: '9000',
    MONGO_URI: 'mongodb://localhost:27017/pipurl',
    APP_URL: 'https://pip.example.com',
    JWT_SECRET: 'a-strong-production-secret-at-least-32-chars',
    CLIENT_URL: 'https://app.example.com, https://admin.example.com',
  });

  assert.equal(config.nodeEnv, 'production');
  assert.equal(config.port, 9000);
  assert.equal(config.appUrl, 'https://pip.example.com/');
  assert.deepEqual(config.corsOrigins, ['https://app.example.com', 'https://admin.example.com']);
});

void test('parseEnv rejects weak JWT_SECRET in production', () => {
  assert.throws(
    () =>
      parseEnv({
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb://localhost:27017/pipurl',
        APP_URL: 'https://pip.example.com',
        JWT_SECRET: 'too-short',
      }),
    /JWT_SECRET must be at least 32 characters in production/
  );
});

void test('parseEnv rejects non-http APP_URL, out-of-range PORT, and invalid JWT_EXPIRES_IN', () => {
  assert.throws(
    () =>
      parseEnv({
        MONGO_URI: 'mongodb://localhost:27017/pipurl',
        APP_URL: 'javascript:alert(1)',
        JWT_SECRET: 'dev-secret',
      }),
    /APP_URL must be a valid http:\/\/ or https:\/\/ URL/
  );

  assert.throws(
    () =>
      parseEnv({
        PORT: '99999',
        MONGO_URI: 'mongodb://localhost:27017/pipurl',
        APP_URL: 'http://localhost:8080/',
        JWT_SECRET: 'dev-secret',
      }),
    /PORT/
  );

  assert.throws(
    () =>
      parseEnv({
        MONGO_URI: 'mongodb://localhost:27017/pipurl',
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
