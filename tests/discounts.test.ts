import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateCouponDiscountToman, getConfiguredDiscount } from '../src/lib/discounts.ts';

test('getConfiguredDiscount: matches codes without regard to case and ignores invalid configuration', () => {
  assert.deepEqual(getConfiguredDiscount('haven10', 'HAVEN10:10, BAD:0'), { code: 'HAVEN10', percent: 10 });
  assert.equal(getConfiguredDiscount('BAD', 'HAVEN10:10, BAD:0'), null);
  assert.equal(getConfiguredDiscount('HAVEN10', 'HAVEN10:101'), null);
});

test('calculateCouponDiscountToman: returns a whole-Toman percentage discount', () => {
  assert.equal(calculateCouponDiscountToman(1_250_000, 10), 125_000);
  assert.equal(calculateCouponDiscountToman(99, 10), 9);
  assert.equal(calculateCouponDiscountToman(-100, 10), 0);
});
