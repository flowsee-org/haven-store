import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidIranianNationalCode,
  normalizeIranianNationalCode,
  toAsciiDigits,
} from '../src/lib/iranian/national-code.ts';

test('toAsciiDigits: converts Persian and Arabic numerals to ASCII', () => {
  assert.equal(toAsciiDigits('۰۱۲۳۴۵۶۷۸۹'), '0123456789');
  assert.equal(toAsciiDigits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(toAsciiDigits('0123456789'), '0123456789');
  assert.equal(toAsciiDigits(''), '');
});

test('isValidIranianNationalCode: rejects invalid inputs, lengths and repeating sequences', () => {
  // Empty, null, non-string
  assert.equal(isValidIranianNationalCode(''), false);
  assert.equal(isValidIranianNationalCode(null), false);
  assert.equal(isValidIranianNationalCode(undefined), false);

  // Invalid length
  assert.equal(isValidIranianNationalCode('12345'), false);
  assert.equal(isValidIranianNationalCode('12345678901'), false);

  // Non-numeric characters
  assert.equal(isValidIranianNationalCode('008457594a'), false);

  // Identical repeating digits (pass Mod-11 formula but are invalid in Iran)
  assert.equal(isValidIranianNationalCode('0000000000'), false);
  assert.equal(isValidIranianNationalCode('1111111111'), false);
  assert.equal(isValidIranianNationalCode('2222222222'), false);
  assert.equal(isValidIranianNationalCode('3333333333'), false);
  assert.equal(isValidIranianNationalCode('4444444444'), false);
  assert.equal(isValidIranianNationalCode('5555555555'), false);
  assert.equal(isValidIranianNationalCode('6666666666'), false);
  assert.equal(isValidIranianNationalCode('7777777777'), false);
  assert.equal(isValidIranianNationalCode('8888888888'), false);
  assert.equal(isValidIranianNationalCode('9999999999'), false);
});

test('isValidIranianNationalCode: verifies valid codes with Mod-11 checksum', () => {
  // 0084575948: Sum = 212, 212 % 11 = 3, 11 - 3 = 8
  assert.equal(isValidIranianNationalCode('0084575948'), true);

  // With Persian numerals: ۰۰۸۴۵۷۵۹۴۸
  assert.equal(isValidIranianNationalCode('۰۰۸۴۵۷۵۹۴۸'), true);

  // With Arabic numerals: ٠٠٨٤٥٧٥٩٤٨
  assert.equal(isValidIranianNationalCode('٠٠٨٤٥٧٥٩٤٨'), true);

  // With hyphens or spaces
  assert.equal(isValidIranianNationalCode('008-457594-8'), true);

  // Wrong check digit should fail
  assert.equal(isValidIranianNationalCode('0084575949'), false);
  assert.equal(isValidIranianNationalCode('0084575947'), false);
});

test('normalizeIranianNationalCode: pads leading zeros and normalizes valid codes', () => {
  // 84575948 is 8 digits -> padded to 0084575948
  assert.equal(normalizeIranianNationalCode('84575948'), '0084575948');

  // Persian input
  assert.equal(normalizeIranianNationalCode('۸۴۵۷۵۹۴۸'), '0084575948');

  // Invalid code returns null
  assert.equal(normalizeIranianNationalCode('1111111111'), null);
  assert.equal(normalizeIranianNationalCode('123'), null);
  assert.equal(normalizeIranianNationalCode('abc'), null);
});
