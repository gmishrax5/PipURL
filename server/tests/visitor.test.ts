import assert from 'node:assert/strict';
import test from 'node:test';
import { hashVisitorIdentity } from '../src/service/visitor.service.js';

void test('hashVisitorIdentity produces deterministic privacy-safe SHA-256 hex digests', () => {
  const hashA1 = hashVisitorIdentity('203.0.113.10', 'TestBrowser/1.0', 'salt-1');
  const hashA2 = hashVisitorIdentity(' 203.0.113.10 ', 'TestBrowser/1.0', 'salt-1');
  const hashB = hashVisitorIdentity('203.0.113.11', 'TestBrowser/1.0', 'salt-1');
  const hashSalted = hashVisitorIdentity('203.0.113.10', 'TestBrowser/1.0', 'salt-2');

  assert.equal(hashA1.length, 64);
  assert.match(hashA1, /^[a-f0-9]{64}$/);
  assert.equal(hashA1, hashA2);
  assert.notEqual(hashA1, hashB);
  assert.notEqual(hashA1, hashSalted);
  assert.equal(hashA1.includes('203.0.113.10'), false);
});
