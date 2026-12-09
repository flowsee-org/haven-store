import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionToken, verifySessionToken } from '../src/lib/auth/session.ts';

test('session token: round-trips phone and name claims', async () => {
  const token = await createSessionToken({ phone: '09121234567', name: 'رضا' });
  const claims = await verifySessionToken(token);
  assert.ok(claims);
  assert.equal(claims.phone, '09121234567');
  assert.equal(claims.name, 'رضا');
  assert.ok(claims.exp > claims.iat);
});

test('session token: rejects tampered, malformed and empty tokens', async () => {
  const token = await createSessionToken({ phone: '09121234567' });
  const [payload, signature] = token.split('.');
  const tampered = `${payload}.${signature.slice(0, -2)}aa`;
  assert.equal(await verifySessionToken(tampered), null);
  assert.equal(await verifySessionToken('not-a-token'), null);
  assert.equal(await verifySessionToken(undefined), null);
  assert.equal(await verifySessionToken(''), null);
});

test('session token: rejects an expired session', async () => {
  const token = await createSessionToken({ phone: '09121234567' }, -10);
  assert.equal(await verifySessionToken(token), null);
});
