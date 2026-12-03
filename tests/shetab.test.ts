import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidShetabCard,
  getShetabBankInfo,
  formatShetabCard,
} from '../src/lib/iranian/shetab.ts';

test('isValidShetabCard: validates 16-digit Shetab card numbers using Luhn mod-10 algorithm', () => {
  // 6104337812345674: Luhn sum = 60 (divisible by 10)
  assert.equal(isValidShetabCard('6104337812345674'), true);

  // With hyphens / spaces: 6104-3378-1234-5674
  assert.equal(isValidShetabCard('6104-3378-1234-5674'), true);
  assert.equal(isValidShetabCard('6104 3378 1234 5674'), true);

  // Persian digits: ۶۱۰۴۳۳۷۸۱۲۳۴۵۶۷۴
  assert.equal(isValidShetabCard('۶۱۰۴۳۳۷۸۱۲۳۴۵۶۷۴'), true);

  // Another valid card: 6037991823456789 (Melli BIN) -> Luhn sum = 90
  assert.equal(isValidShetabCard('6037991823456789'), true);

  // Invalid checksum (last digit off by 1)
  assert.equal(isValidShetabCard('6104337812345675'), false);
  assert.equal(isValidShetabCard('6037991823456788'), false);
});

test('isValidShetabCard: rejects invalid inputs, lengths and characters', () => {
  assert.equal(isValidShetabCard(''), false);
  assert.equal(isValidShetabCard(null), false);
  assert.equal(isValidShetabCard(undefined), false);
  assert.equal(isValidShetabCard('123456'), false);
  assert.equal(isValidShetabCard('61043378123456789'), false); // 17 digits
  assert.equal(isValidShetabCard('610433781234567a'), false); // letter
});

test('getShetabBankInfo: identifies Iranian bank name and metadata from 6-digit BIN', () => {
  // Bank Mellat (610433)
  const mellat = getShetabBankInfo('6104337812345674');
  assert.notEqual(mellat, null);
  assert.equal(mellat?.nameEn, 'Mellat');
  assert.equal(mellat?.nameFa, 'بانک ملت');

  // Bank Melli Iran (603799)
  const melli = getShetabBankInfo('6037991823456789');
  assert.notEqual(melli, null);
  assert.equal(melli?.nameEn, 'Bank Melli Iran');
  assert.equal(melli?.nameFa, 'بانک ملی ایران');

  // BluBank Neobank (823637)
  const blubank = getShetabBankInfo('8236370012345678');
  assert.notEqual(blubank, null);
  assert.equal(blubank?.isNeobank, true);
  assert.equal(blubank?.nameFa, 'بلوبانک (سامان)');

  // Unknown BIN
  assert.equal(getShetabBankInfo('1111110000000000'), null);
});

test('formatShetabCard: formats 16-digit card into 4-digit groups with optional masking', () => {
  // Unmasked
  const formatted = formatShetabCard('6104337812345674');
  assert.equal(formatted, '۶۱۰۴-۳۳۷۸-۱۲۳۴-۵۶۷۴');

  // Masked (middle 6 digits hidden: 6104-33**-****-5674)
  const masked = formatShetabCard('6104337812345674', true);
  assert.equal(masked, '۶۱۰۴-۳۳**-****-۵۶۷۴');
});
