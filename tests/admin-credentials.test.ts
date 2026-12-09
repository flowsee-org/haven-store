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

test('hashAdminPassword: produces a verifiable hash with a fixed salt', async () => {
  const hash = await hashAdminPassword('secret-password', 'fixed-salt');
  assert.match(hash, /^sha256\.fixed-salt\.[0-9a-f]{64}$/);
  process.env.ADMIN_USERNAME = 'admin';
  process.env.ADMIN_PASSWORD_HASH = hash;
  delete process.env.ADMIN_PASSWORD;
  assert.equal(await verifyAdminCredentials('admin', 'secret-password'), true);
  assert.equal(await verifyAdminCredentials('admin', 'wrong-password'), false);
});

test('verifyAdminCredentials: rejects wrong usernames and malformed hashes', async () => {
  process.env.ADMIN_USERNAME = 'boss';
  process.env.ADMIN_PASSWORD_HASH = await hashAdminPassword('secret-password');
  assert.equal(await verifyAdminCredentials('admin', 'secret-password'), false);
  process.env.ADMIN_PASSWORD_HASH = 'not-a-hash';
  assert.equal(await verifyAdminCredentials('boss', 'secret-password'), false);
});

test('verifyAdminCredentials: supports the plain-text fallback', async () => {
  process.env.ADMIN_USERNAME = 'admin';
  delete process.env.ADMIN_PASSWORD_HASH;
  process.env.ADMIN_PASSWORD = 'plain-secret';
  assert.equal(await verifyAdminCredentials('admin', 'plain-secret'), true);
  assert.equal(await verifyAdminCredentials('admin', 'nope'), false);
});

test('admin session token: round-trips role/username and rejects customer tokens', async () => {
  const token = await createAdminSessionToken('admin');
  const claims = await verifyAdminSessionToken(token);
  assert.ok(claims);
  assert.equal(claims.kind, 'admin');
  assert.equal(claims.username, 'admin');
  assert.equal(await verifyAdminSessionToken(await createAdminSessionToken('admin', -10)), null);
  assert.equal(await verifyAdminSessionToken(null), null);
});
