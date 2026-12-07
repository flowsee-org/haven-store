import test from 'node:test';
import assert from 'node:assert/strict';
import { otpRequestSchema, otpVerifySchema, profileSchema } from '../src/lib/validation/auth.ts';

test('otpRequestSchema: normalizes Iranian mobile formats', () => {
  const parsed = otpRequestSchema.safeParse({ phone: '+989121234567' });
  assert.equal(parsed.success, true);
  if (parsed.success) assert.equal(parsed.data.phone, '09121234567');
});

test('otpRequestSchema: rejects invalid phone numbers', () => {
  assert.equal(otpRequestSchema.safeParse({ phone: '12345' }).success, false);
});

test('otpVerifySchema: requires a 6-digit code', () => {
  assert.equal(otpVerifySchema.safeParse({ phone: '09121234567', code: '123' }).success, false);
  assert.equal(otpVerifySchema.safeParse({ phone: '09121234567', code: '123456' }).success, true);
});

test('profileSchema: validates optional email and Iranian national code', () => {
  const valid = profileSchema.safeParse({ name: 'رضا رستمی', email: '', nationalCode: '0084575948' });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.email, '');
    assert.equal(valid.data.nationalCode, '0084575948');
  }
  assert.equal(profileSchema.safeParse({ name: 'رضا', nationalCode: '0084575949' }).success, false);
  assert.equal(profileSchema.safeParse({ name: 'رضا', email: 'bad-email' }).success, false);
  assert.equal(profileSchema.safeParse({ name: 'ر' }).success, false);
});
