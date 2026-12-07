/**
 * Product search helpers for live search.
 * Tolerant matching across Persian/Arabic digits and characters.
 */

export const MAX_SEARCH_RESULTS = 8;

/** Normalizes Persian/Arabic digits and characters for tolerant search matching. */
export function normalizeSearch(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String.fromCharCode('0'.charCodeAt(0) + (d.charCodeAt(0) - '۰'.charCodeAt(0))))
    .replace(/[٠-٩]/g, (d) => String.fromCharCode('0'.charCodeAt(0) + (d.charCodeAt(0) - '٠'.charCodeAt(0))))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[^\u0600-\u065f\u0670-\u06d2a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns true when a product matches the search term. */
export function productMatchesTerm(product: { name: string; category: string; slug: string }, term: string): boolean {
  const n = normalizeSearch((product.name + ' ' + product.category + ' ' + product.slug).toLowerCase());
  const t = normalizeSearch(term.toLowerCase());
  if (!t) return false;
  return n.includes(t) || n.split(' ').some((word) => word.startsWith(t));
}

/** Filters a product list to matches, capped at MAX_SEARCH_RESULTS. */
export function searchProducts(
  products: Array<{ name: string; category: string; slug: string }>,
  term: string,
  limit: number = MAX_SEARCH_RESULTS
): Array<{ name: string; category: string; slug: string }> {
  const t = term.trim();
  if (!t) return [];
  return products.filter((product) => productMatchesTerm(product, t)).slice(0, limit);
}
