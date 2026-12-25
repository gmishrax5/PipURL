import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import { BCRYPT_SALT_ROUNDS } from '../src/service/auth.service.js';
import { getPgErrorCode, isInvalidUuidError, isUniqueViolation } from '../src/utils/errors.js';

void test('bcrypt hashing uses cost factor 12 and verifies passwords correctly', async () => {
  assert.equal(BCRYPT_SALT_ROUNDS, 12);

  const plainPassword = 'StrongPassword123!';
  const hashed = await bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
  assert.equal(bcrypt.getRounds(hashed), BCRYPT_SALT_ROUNDS);
  assert.equal(await bcrypt.compare(plainPassword, hashed), true);
  assert.equal(await bcrypt.compare('WrongPassword123!', hashed), false);
});

void test('PostgreSQL error helpers detect both raw pg errors and Drizzle wrapped errors', () => {
  assert.equal(isUniqueViolation({ code: '23505' }), true);
  assert.equal(isUniqueViolation({ cause: { code: '23505' } }), true);
  assert.equal(isUniqueViolation({ code: '22P02' }), false);

  assert.equal(isInvalidUuidError({ cause: { code: '22P02' } }), true);
  assert.equal(getPgErrorCode({ message: 'other error' }), undefined);
});
