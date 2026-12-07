import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionToken, verifySessionToken } from '../src/lib/auth/session.ts';

test('session token: round-trips phone and name claims', () => {
  const token = createSessionToken({ phone: '09121234567', name: 'رضا' });
  const claims = verifySessionToken(token);
  assert.ok(claims);
  assert.equal(claims.phone, '09121234567');
  assert.equal(claims.name, 'رضا');
  assert.ok(claims.exp > claims.iat);
});

test('session token: rejects tampered, malformed and empty tokens', () => {
  const token = createSessionToken({ phone: '09121234567' });
  const [payload, signature] = token.split('.');
  const tampered = `${payload}.${signature.slice(0, -2)}aa`;
  assert.equal(verifySessionToken(tampered), null);
  assert.equal(verifySessionToken('not-a-token'), null);
  assert.equal(verifySessionToken(undefined), null);
  assert.equal(verifySessionToken(''), null);
});

test('session token: rejects an expired session', () => {
  const token = createSessionToken({ phone: '09121234567' }, -10);
  assert.equal(verifySessionToken(token), null);
});
