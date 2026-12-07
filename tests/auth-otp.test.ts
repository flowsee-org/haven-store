import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { issueOtp, resetOtpStore, verifyOtp } from '../src/lib/auth/otp.ts';

beforeEach(() => resetOtpStore());

test('issueOtp: returns a 6-digit code and a future expiry', () => {
  const result = issueOtp('09121234567');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.match(result.code, /^\d{6}$/);
  assert.ok(result.expiresAt > Date.now());
});

test('issueOtp: enforces the resend cooldown', () => {
  assert.equal(issueOtp('09121234567').ok, true);
  const second = issueOtp('09121234567');
  assert.equal(second.ok, false);
  if (!second.ok) assert.equal(second.reason, 'COOLDOWN');
});

test('verifyOtp: accepts the correct code once and rejects reuse', () => {
  const issued = issueOtp('09121234567');
  if (!issued.ok) throw new Error('OTP issue failed');
  assert.equal(verifyOtp('09121234567', issued.code).ok, true);
  const reused = verifyOtp('09121234567', issued.code);
  assert.equal(reused.ok, false);
  if (!reused.ok) assert.equal(reused.reason, 'CONSUMED');
});

test('verifyOtp: rejects unknown phones, wrong codes and too many attempts', () => {
  const missing = verifyOtp('09129999999', '123456');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'NOT_FOUND');

  const issued = issueOtp('09121234567');
  if (!issued.ok) throw new Error('OTP issue failed');
  const wrong = issued.code === '000000' ? '111111' : '000000';
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const result = verifyOtp('09121234567', wrong);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.reason, 'INVALID');
  }
  const locked = verifyOtp('09121234567', issued.code);
  assert.equal(locked.ok, false);
  if (!locked.ok) assert.equal(locked.reason, 'TOO_MANY_ATTEMPTS');
});
