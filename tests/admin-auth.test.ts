import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractAdminToken,
  isAdminTokenValid,
} from '../src/lib/auth/admin-token.ts';

test('extractAdminToken: extracts Authorization Bearer token first', () => {
  const headers = new Headers({
    authorization: 'Bearer secret-token-123',
    'x-admin-token': 'fallback-token',
  });
  assert.equal(extractAdminToken(headers), 'secret-token-123');
});

test('extractAdminToken: supports case-insensitive Bearer prefix and falls back to x-admin-token', () => {
  const bearerLower = new Headers({ authorization: 'bearer   my-key  ' });
  assert.equal(extractAdminToken(bearerLower), 'my-key');

  const headerOnly = new Headers({ 'x-admin-token': '  header-key  ' });
  assert.equal(extractAdminToken(headerOnly), 'header-key');

  const emptyAuthFallback = new Headers({
    authorization: 'Bearer   ',
    'x-admin-token': 'fallback-only',
  });
  assert.equal(extractAdminToken(emptyAuthFallback), 'fallback-only');

  const none = new Headers();
  assert.equal(extractAdminToken(none), '');
});

test('isAdminTokenValid: uses constant-time comparison and rejects invalid/empty inputs', () => {
  assert.equal(isAdminTokenValid('super-secret-token', 'super-secret-token'), true);
  assert.equal(isAdminTokenValid('super-secret-tokeN', 'super-secret-token'), false);
  assert.equal(isAdminTokenValid('short', 'super-secret-token'), false);
  assert.equal(isAdminTokenValid('', 'super-secret-token'), false);
  assert.equal(isAdminTokenValid('super-secret-token', undefined), false);
  assert.equal(isAdminTokenValid('super-secret-token', ''), false);
});
