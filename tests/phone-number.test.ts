import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidIranianMobile,
  normalizeIranianMobile,
  canonicalizeIranianMobile,
  detectIranianOperator,
} from '../src/lib/iranian/phone-number.ts';

test('isValidIranianMobile: validates diverse Iranian mobile formats', () => {
  // Standard 09... national format
  assert.equal(isValidIranianMobile('09121234567'), true);
  assert.equal(isValidIranianMobile('09351234567'), true);
  assert.equal(isValidIranianMobile('09211234567'), true);

  // E.164 format with +98
  assert.equal(isValidIranianMobile('+989121234567'), true);

  // International 0098 format
  assert.equal(isValidIranianMobile('00989121234567'), true);

  // Prefix without plus: 989...
  assert.equal(isValidIranianMobile('989121234567'), true);

  // 10-digit without leading zero: 9121234567
  assert.equal(isValidIranianMobile('9121234567'), true);

  // Persian Unicode digits: ۰۹۱۲۱۲۳۴۵۶۷
  assert.equal(isValidIranianMobile('۰۹۱۲۱۲۳۴۵۶۷'), true);

  // Formatted with spaces or hyphens: 0912-123-4567
  assert.equal(isValidIranianMobile('0912-123-4567'), true);
});

test('isValidIranianMobile: rejects non-mobile numbers and invalid lengths', () => {
  // Landlines (Tehran 021, Isfahan 031, etc.)
  assert.equal(isValidIranianMobile('02188776655'), false);
  assert.equal(isValidIranianMobile('03132224455'), false);

  // Too short
  assert.equal(isValidIranianMobile('091212345'), false);

  // Too long
  assert.equal(isValidIranianMobile('0912123456789'), false);

  // Non-numeric
  assert.equal(isValidIranianMobile('0912123456a'), false);

  // Null, undefined, empty
  assert.equal(isValidIranianMobile(''), false);
  assert.equal(isValidIranianMobile(null), false);
  assert.equal(isValidIranianMobile(undefined), false);
});

test('normalizeIranianMobile: standardizes phone to national, e164 and detects operator', () => {
  // Hamrah-e Aval (MCI)
  const mci = normalizeIranianMobile('+989121234567');
  assert.notEqual(mci, null);
  assert.equal(mci?.national, '09121234567');
  assert.equal(mci?.e164, '+989121234567');
  assert.equal(mci?.core, '9121234567');
  assert.equal(mci?.operator, 'MCI');

  // MTN Irancell
  const irancell = normalizeIranianMobile('۰۹۳۵۱۲۳۴۵۶۷');
  assert.notEqual(irancell, null);
  assert.equal(irancell?.national, '09351234567');
  assert.equal(irancell?.e164, '+989351234567');
  assert.equal(irancell?.operator, 'IRANCELL');

  // RighTel
  const rightel = normalizeIranianMobile('00989211234567');
  assert.notEqual(rightel, null);
  assert.equal(rightel?.operator, 'RIGHTEL');

  // Shatel Mobile
  const shatel = normalizeIranianMobile('09981234567');
  assert.notEqual(shatel, null);
  assert.equal(shatel?.operator, 'SHATEL_MOBILE');

  // SamanTel
  const samantel = normalizeIranianMobile('09991234567');
  assert.notEqual(samantel, null);
  assert.equal(samantel?.operator, 'SAMANTEL');
});

test('canonicalizeIranianMobile: returns 09XXXXXXXXX or throws Error', () => {
  assert.equal(canonicalizeIranianMobile('+989121234567'), '09121234567');
  assert.equal(canonicalizeIranianMobile('۰۹۳۵۹۸۷۶۵۴۳'), '09359876543');

  assert.throws(() => {
    canonicalizeIranianMobile('02188776655');
  }, /شماره موبایل وارد شده نامعتبر است/);
});
