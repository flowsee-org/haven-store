export type ProductReview = {
  id: string;
  productSlug: string;
  author: string;
  rating: number; // 1-5
  title: string;
  comment: string;
  date: string; // ISO
  verifiedPurchase: boolean;
  helpful: number;
};

const REVIEW_STORAGE_KEY = 'haven-reviews';

function readReviews(): ProductReview[] {
  try {
    const raw = localStorage.getItem(REVIEW_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persist(reviews: ProductReview[]): void {
  try {
    localStorage.setItem(REVIEW_STORAGE_KEY, JSON.stringify(reviews));
  } catch {}
  window.dispatchEvent(new Event('haven-reviews'));
}

export function getReviews(productSlug: string): ProductReview[] {
  return readReviews().filter((r) => r.productSlug === productSlug).sort((a, b) => b.date.localeCompare(a.date));
}

export function getReviewStats(productSlug: string) {
  const reviews = getReviews(productSlug);
  const count = reviews.length;
  const average = count ? reviews.reduce((sum, r) => sum + r.rating, 0) / count : 0;
  const distribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.rating === star).length,
    percent: count ? Math.round((reviews.filter((r) => r.rating === star).length / count) * 100) : 0,
  }));
  return { count, average, distribution };
}

export function addReview(review: Omit<ProductReview, 'id' | 'date' | 'helpful'>): ProductReview {
  const reviews = readReviews();
  const next: ProductReview = {
    ...review,
    id: crypto.randomUUID?.() ?? `rev-${Date.now()}`,
    date: new Date().toISOString(),
    helpful: 0,
  };
  persist([next, ...reviews]);
  return next;
}

export function toggleHelpful(reviewId: string): void {
  const reviews = readReviews();
  const next = reviews.map((r) => (r.id === reviewId ? { ...r, helpful: r.helpful + 1 } : r));
  persist(next);
}

export function hasUserReviewed(productSlug: string, author: string): boolean {
  return readReviews().some((r) => r.productSlug === productSlug && r.author === author);
}

export function estimateReadMinutes(text: string): number {
  const wordsPerMinute = 200; // Persian reading pace estimate
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}
