import assert from 'node:assert/strict';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import User, { BCRYPT_SALT_ROUNDS } from '../src/models/user.model.js';

void test('User model excludes password by default and strips sensitive fields in JSON', () => {
  const passwordPath = User.schema.path('password') as { options?: { select?: boolean } };
  assert.equal(passwordPath.options?.select, false);

  const user = new User({
    name: 'Alice',
    email: 'alice@example.com',
    password: 'StrongPassword123!',
  });

  const serialized = user.toJSON() as unknown as Record<string, unknown>;
  assert.equal(serialized.name, 'Alice');
  assert.equal(serialized.email, 'alice@example.com');
  assert.equal('password' in serialized, false);
  assert.equal('__v' in serialized, false);
});

void test('User password hashing uses bcrypt with cost factor 12 and verifies correctly', async () => {
  assert.equal(BCRYPT_SALT_ROUNDS, 12);

  const plainPassword = 'StrongPassword123!';
  const hashed = await bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);
  assert.equal(bcrypt.getRounds(hashed), BCRYPT_SALT_ROUNDS);

  const user = new User({
    name: 'Bob',
    email: 'bob@example.com',
    password: hashed,
  });

  assert.equal(await user.comparePassword(plainPassword), true);
  assert.equal(await user.comparePassword('WrongPassword123!'), false);
});
