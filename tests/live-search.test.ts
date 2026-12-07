import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearch, productMatchesTerm, searchProducts } from '../src/lib/search.ts';

test('normalizeSearch: converts Persian and Arabic digits to ASCII', () => {
  assert.equal(normalizeSearch('۱۲۳۴۵۶۷۸۹۰'), '1234567890');
  assert.equal(normalizeSearch('٠١٢٣٤٥٦٧٨٩'), '0123456789');
});

test('normalizeSearch: maps Arabic yeh/kaf to Persian', () => {
  assert.equal(normalizeSearch('مجله'), 'مجله');
  assert.equal(normalizeSearch('كيفك'), 'کیفک');
});

test('normalizeSearch: strips punctuation and collapses whitespace', () => {
  assert.equal(normalizeSearch('شلوار  راحتی!'), 'شلوار راحتی');
});

test('productMatchesTerm: matches name substring', () => {
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی راه‌راه صورتی', category: 'شلوار', slug: 'pink-stripe-pants' }, 'راه‌راه'), true);
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی راه‌راه صورتی', category: 'شلوار', slug: 'pink-stripe-pants' }, 'صورتی'), true);
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی راه‌راه صورتی', category: 'شلوار', slug: 'pink-stripe-pants' }, 'تيشرت'), false);
});

test('productMatchesTerm: matches category', () => {
  assert.equal(productMatchesTerm({ name: 'تیشرت راه‌راه', category: 'تیشرت', slug: 'striped-tee' }, 'تيشرت'), true);
});

test('productMatchesTerm: matches prefix of a word', () => {
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی راه‌راه صورتی', category: 'شلوار', slug: 'pink-stripe-pants' }, 'شلوار راح'), true);
});

test('productMatchesTerm: empty term returns false', () => {
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی', category: 'شلوار', slug: 'pants' }, ''), false);
  assert.equal(productMatchesTerm({ name: 'شلوار راحتی', category: 'شلوار', slug: 'pants' }, '   '), false);
});

test('searchProducts: caps results at limit', () => {
  const products = [
    { name: 'شلوار صورتی', category: 'شلوار', slug: 'pants-pink' },
    { name: 'شلوار آبی', category: 'شلوار', slug: 'pants-blue' },
    { name: 'شلوار مشکی', category: 'شلوار', slug: 'pants-black' },
    { name: 'تيشرت سبز', category: 'تيشرت', slug: 'tee-green' },
  ];
  const results = searchProducts(products, 'شلوار');
  assert.equal(results.length, 3);
  assert.equal(results[0].slug, 'pants-pink');
});

test('searchProducts: returns empty for no matches', () => {
  const products = [{ name: 'تيشرت سبز', category: 'تيشرت', slug: 'tee-green' }];
  assert.equal(searchProducts(products, 'شلوار').length, 0);
});

test('searchProducts: empty term returns empty', () => {
  const products = [{ name: 'تيشرت سبز', category: 'تيشرت', slug: 'tee-green' }];
  assert.equal(searchProducts(products, '').length, 0);
});
