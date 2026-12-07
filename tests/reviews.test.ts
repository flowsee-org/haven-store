import test from 'node:test';
import assert from 'node:assert/strict';

// ---- Minimal DOM stubs for localStorage/window ----
const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => { store.clear(); },
  length: 0,
  key: () => null,
} as unknown as Storage;

let dispatched = 0;
globalThis.window = {
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => { dispatched += 1; return true; },
} as unknown as Window & typeof globalThis;

const {
  addReview,
  getReviews,
  getReviewStats,
  toggleHelpful,
  hasUserReviewed,
  estimateReadMinutes,
} = await import('../src/lib/reviews.ts');

const slug = 'pink-stripe-pants';

test('reviews: empty product has no reviews and zero stats', () => {
  store.clear();
  assert.equal(getReviews(slug).length, 0);
  const stats = getReviewStats(slug);
  assert.equal(stats.count, 0);
  assert.equal(stats.average, 0);
  assert.equal(stats.distribution.length, 5);
});

test('reviews: add and retrieve a review', () => {
  store.clear();
  const r = addReview({
    productSlug: slug,
    author: 'سارا محمدی',
    rating: 5,
    title: 'پارچه بسیار نرم بود',
    comment: 'تن‌خور عالی و رنگ مثل عکس.',
    verifiedPurchase: true,
  });
  assert.equal(r.author, 'سارا محمدی');
  assert.equal(r.rating, 5);
  assert.equal(r.verifiedPurchase, true);
  assert.ok(r.id);
  assert.ok(r.date);
  assert.equal(r.helpful, 0);

  const list = getReviews(slug);
  assert.equal(list.length, 1);
  assert.equal(list[0].id, r.id);
  assert.ok(hasUserReviewed(slug, 'سارا محمدی'));
  assert.ok(!hasUserReviewed(slug, 'Someone else'));
});

test('reviews: ordering is newest first', () => {
  store.clear();
  const first = addReview({ productSlug: slug, author: 'A', rating: 1, title: 't', comment: 'c', verifiedPurchase: false });
  // advance time slightly
  const second = addReview({ productSlug: slug, author: 'B', rating: 5, title: 't2', comment: 'c2', verifiedPurchase: false });
  const list = getReviews(slug);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, second.id);
  assert.equal(list[1].id, first.id);
});

test('reviews: stats average and distribution', () => {
  store.clear();
  addReview({ productSlug: slug, author: 'A', rating: 5, title: 't', comment: 'c', verifiedPurchase: false });
  addReview({ productSlug: slug, author: 'B', rating: 4, title: 't', comment: 'c', verifiedPurchase: false });
  addReview({ productSlug: slug, author: 'C', rating: 5, title: 't', comment: 'c', verifiedPurchase: false });
  const stats = getReviewStats(slug);
  assert.equal(stats.count, 3);
  assert.equal(stats.average, 14 / 3);
  const by5 = stats.distribution.find((d) => d.star === 5);
  assert.ok(by5, 'expected a 5-star bucket');
  assert.equal(by5.count, 2);
  assert.equal(by5.percent, 67);
});

test('reviews: toggleHelpful increments helpful count', () => {
  store.clear();
  const r = addReview({ productSlug: slug, author: 'A', rating: 5, title: 't', comment: 'c', verifiedPurchase: false });
  toggleHelpful(r.id);
  const list = getReviews(slug);
  assert.equal(list[0].helpful, 1);
  toggleHelpful(r.id);
  assert.equal(getReviews(slug)[0].helpful, 2);
});

test('reviews: estimateReadMinutes', () => {
  assert.equal(estimateReadMinutes('کلماتی'), 1);
  assert.equal(estimateReadMinutes(' '.repeat(500)), 1);
  // ~200 words per minute -> 400 words = 2 minutes
  assert.equal(estimateReadMinutes('کلمه '.repeat(400)), 2);
});

const { starsOf } = await import('../src/lib/star-math.ts');

test('starsOf: rounds ratings to the nearest half-star', () => {
  assert.deepEqual(starsOf(0), { full: 0, half: false, empty: 5 });
  assert.deepEqual(starsOf(3), { full: 3, half: false, empty: 2 });
  assert.deepEqual(starsOf(4.5), { full: 4, half: true, empty: 0 });
  assert.deepEqual(starsOf(4.7), { full: 4, half: true, empty: 0 }); // nearest half of 4.7 is 4.5
  assert.deepEqual(starsOf(4.8), { full: 5, half: false, empty: 0 }); // rounds up to 5
  assert.deepEqual(starsOf(4.2), { full: 4, half: false, empty: 1 });
  assert.deepEqual(starsOf(5), { full: 5, half: false, empty: 0 });
});

test('starsOf: clamps out-of-range ratings', () => {
  assert.deepEqual(starsOf(-3), { full: 0, half: false, empty: 5 });
  assert.deepEqual(starsOf(9), { full: 5, half: false, empty: 0 });
});
