import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseImagesJson,
  productPayloadSchema,
  slugifyProductTitle,
} from '../src/lib/validation/product.ts';

test('parseImagesJson: parses valid JSON string arrays and handles invalid payloads safely', () => {
  assert.deepEqual(parseImagesJson('["/images/a.webp", "/images/b.webp"]'), [
    '/images/a.webp',
    '/images/b.webp',
  ]);
  assert.deepEqual(parseImagesJson('["/ok.webp", 123, "", null]'), ['/ok.webp']);
  assert.deepEqual(parseImagesJson('not-valid-json'), []);
  assert.deepEqual(parseImagesJson('{"a":1}'), []);
  assert.deepEqual(parseImagesJson(null), []);
});

test('productPayloadSchema: accepts valid payload, strips Prisma id/productId, defaults priceDiff, normalizes hex', () => {
  const result = productPayloadSchema.safeParse({
    title: 'شلوار راحتی راه‌راه صورتی',
    description: 'پارچه نخی سبک',
    category: 'شلوار',
    pattern: 'راه‌راه',
    basePrice: 680000,
    images: ['/images/products/pink.webp'],
    isActive: false,
    variants: [
      {
        id: 'var_123',
        productId: 'prod_123',
        colorName: 'صورتی',
        colorHex: '#F4B8C1',
        size: 'M',
        stock: 5,
      },
    ],
  });

  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.isActive, false);
    assert.equal(result.data.variants[0].colorHex, '#f4b8c1');
    assert.equal(result.data.variants[0].priceDiff, 0);
    assert.equal('id' in result.data.variants[0], false);
    assert.equal('productId' in result.data.variants[0], false);
  }
});

test('productPayloadSchema: rejects duplicate (colorHex, size) variants even with mixed case', () => {
  const result = productPayloadSchema.safeParse({
    title: 'تیشرت نخی',
    basePrice: 450000,
    variants: [
      { colorName: 'مشکی', colorHex: '#1F2937', size: 'M', stock: 3 },
      { colorName: 'مشکی تیره', colorHex: '#1f2937', size: 'm', stock: 2 },
    ],
  });

  assert.equal(result.success, false);
});

test('productPayloadSchema: rejects low/negative basePrice, negative stock, and empty variants', () => {
  assert.equal(
    productPayloadSchema.safeParse({
      title: 'تست',
      basePrice: 500,
      variants: [{ colorName: 'سفید', colorHex: '#ffffff', size: 'S', stock: 1 }],
    }).success,
    false
  );

  assert.equal(
    productPayloadSchema.safeParse({
      title: 'تست',
      basePrice: 100000,
      variants: [{ colorName: 'سفید', colorHex: '#ffffff', size: 'S', stock: -1 }],
    }).success,
    false
  );

  assert.equal(
    productPayloadSchema.safeParse({
      title: 'تست',
      basePrice: 100000,
      variants: [],
    }).success,
    false
  );
});

test('slugifyProductTitle: preserves explicit slug or generates title-based slug with suffix', () => {
  assert.equal(slugifyProductTitle('تیشرت نخی', 'cotton tee 01'), 'cotton-tee-01');
  const generated = slugifyProductTitle('شلوار راحتی');
  assert.match(generated, /^شلوار-راحتی-[0-9a-f]{6}$/);
});
