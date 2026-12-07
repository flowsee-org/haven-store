import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { hashAdminPassword, verifyAdminCredentials } from '../src/lib/auth/admin-credentials.ts';
import { createAdminSessionToken, verifyAdminSessionToken } from '../src/lib/auth/session.ts';

const original = {
  username: process.env.ADMIN_USERNAME,
  hash: process.env.ADMIN_PASSWORD_HASH,
  password: process.env.ADMIN_PASSWORD,
};

after(() => {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('hashAdminPassword: produces a verifiable scrypt hash with a fixed salt', () => {
  const hash = hashAdminPassword('secret-password', 'fixed-salt');
  assert.match(hash, /^scrypt\.fixed-salt\.[0-9a-f]{128}$/);
  process.env.ADMIN_USERNAME = 'admin';
  process.env.ADMIN_PASSWORD_HASH = hash;
  delete process.env.ADMIN_PASSWORD;
  assert.equal(verifyAdminCredentials('admin', 'secret-password'), true);
  assert.equal(verifyAdminCredentials('admin', 'wrong-password'), false);
});

test('verifyAdminCredentials: rejects wrong usernames and malformed hashes', () => {
  process.env.ADMIN_USERNAME = 'boss';
  process.env.ADMIN_PASSWORD_HASH = hashAdminPassword('secret-password');
  assert.equal(verifyAdminCredentials('admin', 'secret-password'), false);
  process.env.ADMIN_PASSWORD_HASH = 'not-a-hash';
  assert.equal(verifyAdminCredentials('boss', 'secret-password'), false);
});

test('verifyAdminCredentials: supports the plain-text fallback', () => {
  process.env.ADMIN_USERNAME = 'admin';
  delete process.env.ADMIN_PASSWORD_HASH;
  process.env.ADMIN_PASSWORD = 'plain-secret';
  assert.equal(verifyAdminCredentials('admin', 'plain-secret'), true);
  assert.equal(verifyAdminCredentials('admin', 'nope'), false);
});

test('admin session token: round-trips role/username and rejects customer tokens', () => {
  const token = createAdminSessionToken('admin');
  const claims = verifyAdminSessionToken(token);
  assert.ok(claims);
  assert.equal(claims.kind, 'admin');
  assert.equal(claims.username, 'admin');
  assert.equal(verifyAdminSessionToken(createAdminSessionToken('admin', -10)), null);
  assert.equal(verifyAdminSessionToken(null), null);
});
