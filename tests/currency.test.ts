import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPersianDigits,
  tomanToRial,
  rialToToman,
  formatToman,
  formatRial,
  calculateVat,
  calculateOrderFinancials,
  numberToPersianWords,
} from '../src/lib/iranian/currency.ts';

test('toPersianDigits: converts English numerals to Persian Unicode digits', () => {
  assert.equal(toPersianDigits('0123456789'), '۰۱۲۳۴۵۶۷۸۹');
  assert.equal(toPersianDigits(1250000), '۱۲۵۰۰۰۰');
  assert.equal(toPersianDigits(1250000n), '۱۲۵۰۰۰۰');
  assert.equal(toPersianDigits(null), '');
  assert.equal(toPersianDigits(undefined), '');
});

test('tomanToRial and rialToToman: converts between currencies (1 Toman = 10 Rials)', () => {
  assert.equal(tomanToRial(150000n), 1500000n);
  assert.equal(tomanToRial(100), 1000n);
  assert.equal(tomanToRial(0n), 0n);

  assert.equal(rialToToman(1500000n), 150000n);
  assert.equal(rialToToman(1000), 100n);
  assert.equal(rialToToman(0n), 0n);
});

test('formatToman and formatRial: formats amounts with 3-digit comma grouping and Persian digits', () => {
  assert.equal(formatToman(1250000n), '۱,۲۵۰,۰۰۰ تومان');
  assert.equal(formatToman(1250000n, false), '۱,۲۵۰,۰۰۰');
  assert.equal(formatToman(0n), '۰ تومان');

  // String input with Persian numerals
  assert.equal(formatToman('۱۲۵۰۰۰۰'), '۱,۲۵۰,۰۰۰ تومان');

  // Rial format
  assert.equal(formatRial(12500000n), '۱۲,۵۰۰,۰۰۰ ریال');
  assert.equal(formatRial(12500000n, false), '۱۲,۵۰۰,۰۰۰');
});

test('calculateVat: accurately computes 10% Iranian VAT per 1403 budget law', () => {
  assert.equal(calculateVat(100000n), 10000n);
  assert.equal(calculateVat(95000n), 9500n);
  assert.equal(calculateVat(0n), 0n);
  assert.equal(calculateVat(-500n), 0n);
});

test('calculateOrderFinancials: computes deterministic order breakdown with VAT, discounts and shipping', () => {
  const items = [
    {
      unitPriceToman: 100000n,
      unitDiscountToman: 10000n,
      quantity: 2, // lineGross = 200,000, lineDiscount = 20,000, taxable = 180,000, VAT = 18,000
    },
    {
      unitPriceToman: 50000n,
      unitDiscountToman: 0n,
      quantity: 1, // lineGross = 50,000, taxable = 50,000, VAT = 5,000
    },
    {
      unitPriceToman: 30000n,
      unitDiscountToman: 0n,
      quantity: 1,
      isTaxExempt: true, // exempt item (e.g. book/medicine): VAT = 0
    },
  ];

  const couponDiscount = 15000n;
  const shippingFee = 45000n;

  const summary = calculateOrderFinancials(items, couponDiscount, shippingFee);

  // Subtotal = 200,000 + 50,000 + 30,000 = 280,000
  assert.equal(summary.subtotalToman, 280000n);

  // Item Discounts = 20,000
  assert.equal(summary.itemDiscountsToman, 20000n);

  // Taxable Subtotal = 280,000 - 20,000 = 260,000
  assert.equal(summary.taxableSubtotalToman, 260000n);

  // Total VAT = 18,000 + 5,000 + 0 = 23,000
  assert.equal(summary.vatAmountToman, 23000n);

  // Net before shipping = 260,000 + 23,000 - 15,000 = 268,000
  // Final Payable = 268,000 + 45,000 = 313,000
  assert.equal(summary.finalPayableToman, 313000n);
});

test('numberToPersianWords: converts numeric values to Persian words', () => {
  assert.equal(numberToPersianWords(0), 'صفر');
  assert.equal(numberToPersianWords(5), 'پنج');
  assert.equal(numberToPersianWords(18), 'هجده');
  assert.equal(numberToPersianWords(45), 'چهل و پنج');
  assert.equal(numberToPersianWords(312), 'سیصد و دوازده');
  assert.equal(numberToPersianWords(1250000), 'یک میلیون و دویست و پنجاه هزار');
  assert.equal(numberToPersianWords(28500000n), 'بیست و هشت میلیون و پانصد هزار');
});
