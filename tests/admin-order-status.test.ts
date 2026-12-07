import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysToKey,
  allowedNextStatuses,
  getDashboardRange,
  getStatusOptions,
  isPaidOrderStatus,
  isTransitionAllowed,
  normalizeOrderStatus,
  orderStatusLabel,
  orderStatusTone,
  parseRangeDays,
  paymentMethodLabel,
  rangeLabel,
  statusFilterValues,
  tehranDayKey,
} from '../src/lib/admin/order-status.ts';

test('normalizeOrderStatus: canonicalises legacy English and Persian values', () => {
  assert.equal(normalizeOrderStatus('PENDING'), 'PENDING_PAYMENT');
  assert.equal(normalizeOrderStatus('pending_payment'), 'PENDING_PAYMENT');
  assert.equal(normalizeOrderStatus('در انتظار پرداخت'), 'PENDING_PAYMENT');
  assert.equal(normalizeOrderStatus('در حال آماده‌سازی'), 'PROCESSING');
  assert.equal(normalizeOrderStatus('در حال آماده سازی'), 'PROCESSING');
  assert.equal(normalizeOrderStatus('پرداخت شده'), 'PAID');
  assert.equal(normalizeOrderStatus('SHIPPED'), 'SHIPPED');
  assert.equal(normalizeOrderStatus('  REFUNDED  '), 'REFUNDED');
  assert.equal(normalizeOrderStatus('UNKNOWN'), null);
  assert.equal(normalizeOrderStatus(''), null);
  assert.equal(normalizeOrderStatus(null), null);
});

test('orderStatusLabel and orderStatusTone: use canonical Persian labels and tones', () => {
  assert.equal(orderStatusLabel('PENDING'), 'در انتظار پرداخت');
  assert.equal(orderStatusLabel('PAID'), 'پرداخت‌شده');
  assert.equal(orderStatusLabel('CUSTOM_VALUE'), 'CUSTOM_VALUE');
  assert.equal(orderStatusLabel(null), 'نامشخص');

  assert.equal(orderStatusTone('PENDING_PAYMENT'), 'amber');
  assert.equal(orderStatusTone('SHIPPED'), 'green');
  assert.equal(orderStatusTone('CANCELLED'), 'gray');
  assert.equal(orderStatusTone('REFUNDED'), 'pink');
  assert.equal(orderStatusTone('not-a-status'), 'gray');
});

test('isPaidOrderStatus: recognises paid canonical codes and legacy Persian labels', () => {
  for (const status of ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED']) {
    assert.equal(isPaidOrderStatus(status), true, status);
  }
  for (const status of ['پرداخت‌شده', 'در حال آماده‌سازی', 'ارسال شده', 'تحویل شده']) {
    assert.equal(isPaidOrderStatus(status), true, status);
  }
  assert.equal(isPaidOrderStatus('PENDING'), false);
  assert.equal(isPaidOrderStatus('CANCELLED'), false);
  assert.equal(isPaidOrderStatus(null), false);
});

test('status transitions: expose only legal next steps and treat self as a no-op', () => {
  assert.deepEqual(allowedNextStatuses('PENDING_PAYMENT'), ['PAID', 'PROCESSING', 'CANCELLED']);
  assert.deepEqual(allowedNextStatuses('SHIPPED'), ['DELIVERED', 'REFUNDED']);
  assert.deepEqual(allowedNextStatuses('CANCELLED'), []);
  assert.deepEqual(allowedNextStatuses('UNKNOWN'), []);

  assert.equal(isTransitionAllowed('PENDING_PAYMENT', 'PROCESSING'), true);
  assert.equal(isTransitionAllowed('PENDING_PAYMENT', 'SHIPPED'), false);
  assert.equal(isTransitionAllowed('SHIPPED', 'DELIVERED'), true);
  assert.equal(isTransitionAllowed('DELIVERED', 'REFUNDED'), true);
  assert.equal(isTransitionAllowed('PAID', 'PAID'), true);
  assert.equal(isTransitionAllowed('CANCELLED', 'PROCESSING'), false);
  assert.equal(isTransitionAllowed('NOPE', 'PROCESSING'), false);
});

test('getStatusOptions: keeps the stored value first and adds legal destinations', () => {
  assert.deepEqual(getStatusOptions('PENDING'), [
    { value: 'PENDING', label: 'در انتظار پرداخت' },
    { value: 'PAID', label: 'پرداخت‌شده' },
    { value: 'PROCESSING', label: 'در حال آماده‌سازی' },
    { value: 'CANCELLED', label: 'لغو شده' },
  ]);

  assert.deepEqual(getStatusOptions('DELIVERED'), [
    { value: 'DELIVERED', label: 'تحویل شده' },
    { value: 'REFUNDED', label: 'مرجوع شده' },
  ]);
});

test('statusFilterValues: includes every legacy alias for a canonical status', () => {
  const values = statusFilterValues('PROCESSING');
  assert.ok(values.includes('PROCESSING'));
  assert.ok(values.includes('در حال آماده‌سازی'));
  assert.ok(values.includes('در حال آماده سازی'));
  assert.ok(!values.includes('SHIPPED'));
});

test('paymentMethodLabel: falls back to card-to-card for legacy rows', () => {
  assert.equal(paymentMethodLabel(null), 'کارت به کارت');
  assert.equal(paymentMethodLabel(undefined), 'کارت به کارت');
  assert.equal(paymentMethodLabel('CARD_TO_CARD'), 'کارت به کارت');
  assert.equal(paymentMethodLabel('ONLINE_GATEWAY'), 'درگاه آنلاین');
  assert.equal(paymentMethodLabel('CUSTOM'), 'CUSTOM');
});

test('range helpers: parse only supported dashboard ranges', () => {
  assert.equal(parseRangeDays('7'), 7);
  assert.equal(parseRangeDays('30'), 30);
  assert.equal(parseRangeDays('90'), 90);
  assert.equal(parseRangeDays('14'), 7);
  assert.equal(parseRangeDays(null), 7);
  assert.equal(parseRangeDays('abc'), 7);
  assert.equal(rangeLabel(30), '۳۰ روز گذشته');
});

test('Tehran day keys respect the +03:30 midnight boundary', () => {
  assert.equal(tehranDayKey(new Date('2026-12-07T20:29:59Z')), '2026-12-07');
  assert.equal(tehranDayKey(new Date('2026-12-07T20:30:00Z')), '2026-12-08');
  assert.equal(addDaysToKey('2026-03-01', -1), '2026-02-28');
  assert.equal(addDaysToKey('2026-12-31', 1), '2027-01-01');
});

test('getDashboardRange: builds inclusive Tehran-day buckets and a previous window', () => {
  const now = new Date('2026-12-07T12:00:00+03:30');
  const range = getDashboardRange(now, 7);

  assert.equal(range.days, 7);
  assert.equal(range.dayKeys.length, 7);
  assert.equal(range.labels.length, 7);
  assert.equal(range.dayKeys[0], '2026-12-01');
  assert.equal(range.dayKeys[6], '2026-12-07');
  assert.equal(range.start.toISOString(), '2026-11-30T20:30:00.000Z');
  assert.equal(range.previousStart.toISOString(), '2026-11-23T20:30:00.000Z');
  assert.ok(range.labels.every((label) => label.length > 0));
});
