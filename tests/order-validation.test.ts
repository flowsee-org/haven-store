import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeOrderItems,
  orderPayloadSchema,
} from '../src/lib/validation/order.ts';

test('orderPayloadSchema: normalizes Persian/E.164 mobile phone and accepts valid payload', () => {
  const res = orderPayloadSchema.safeParse({
    customerName: 'سارا محمدی',
    customerEmail: 'sara@example.com',
    customerPhone: '+98۹۱۲۱۲۳۴۵۶۷',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    postalCode: '1234567890',
    deliverySlot: 'morning',
    items: [{ variantId: 'var_1', quantity: 2 }],
  });

  assert.equal(res.success, true);
  if (res.success) {
    assert.equal(res.data.customerPhone, '09121234567');
    assert.equal(res.data.items[0].quantity, 2);
  }
});

test('orderPayloadSchema: accepts an empty optional email for saved-address checkout', () => {
  const res = orderPayloadSchema.safeParse({
    customerName: 'سارا محمدی',
    customerEmail: '',
    customerPhone: '09121234567',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    deliverySlot: 'evening',
    items: [{ variantId: 'var_1', quantity: 1 }],
  });

  assert.equal(res.success, true);
  if (res.success) assert.equal(res.data.customerEmail, '');
});

test('orderPayloadSchema: rejects negative, zero, float, and string quantities', () => {
  for (const badQty of [-5, 0, 1.5, '2', null]) {
    const res = orderPayloadSchema.safeParse({
      customerName: 'سارا محمدی',
      customerEmail: 'sara@example.com',
      customerPhone: '09121234567',
      address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
      deliverySlot: 'morning',
      items: [{ variantId: 'var_1', quantity: badQty }],
    });
    assert.equal(res.success, false, `Expected quantity ${String(badQty)} to fail`);
  }
});

test('orderPayloadSchema: rejects invalid phone numbers and empty items', () => {
  const badPhone = orderPayloadSchema.safeParse({
    customerName: 'سارا محمدی',
    customerEmail: 'sara@example.com',
    customerPhone: '02188776655',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    items: [{ variantId: 'var_1', quantity: 1 }],
  });
  assert.equal(badPhone.success, false);

  const emptyItems = orderPayloadSchema.safeParse({
    customerName: 'سارا محمدی',
    customerEmail: 'sara@example.com',
    customerPhone: '09121234567',
    address: 'تهران، خیابان ولیعصر، پلاک ۱۰',
    items: [],
  });
  assert.equal(emptyItems.success, false);
});

test('mergeOrderItems: aggregates duplicate variantId quantities cleanly', () => {
  const merged = mergeOrderItems([
    { variantId: 'v1', quantity: 2 },
    { variantId: 'v2', quantity: 1 },
    { variantId: 'v1', quantity: 3 },
  ]);

  assert.deepEqual(merged, [
    { variantId: 'v1', quantity: 5 },
    { variantId: 'v2', quantity: 1 },
  ]);
});
