import test from 'node:test';
import assert from 'node:assert/strict';
import { processCardPayment } from '../src/lib/payments/card.ts';

test('processCardPayment: rejects missing card holder', () => {
  const result = processCardPayment({ cardNumber: '6104337812345674', cardHolder: '   ' });
  assert.equal(result.valid, false);
  assert.ok(result.error);
});

test('processCardPayment: accepts valid card and resolves bank BIN', () => {
  const result = processCardPayment({ cardNumber: '6104337812345674', cardHolder: 'رضا رستمی' });
  assert.equal(result.valid, true);
  assert.equal(result.bankName, 'بانک ملت');
});

test('processCardPayment: rejects invalid card number', () => {
  const result = processCardPayment({ cardNumber: '1234123412341234', cardHolder: 'رضا رستمی' });
  assert.equal(result.valid, false);
  assert.ok(result.error);
});

test('processCardPayment: strips separators before validation', () => {
  const result = processCardPayment({ cardNumber: '6104-3378-1234-5674', cardHolder: 'رضا رستمی' });
  assert.equal(result.valid, true);
});
