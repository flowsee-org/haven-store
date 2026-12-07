/** Rounds a rating to the nearest half-star and splits it into full/half/empty counts (out of 5). */
export function starsOf(rating: number): { full: number; half: boolean; empty: number } {
  const rounded = Math.round(Math.min(5, Math.max(0, rating)) * 2) / 2;
  const full = Math.floor(rounded);
  const half = rounded % 1 === 0.5;
  const empty = 5 - full - (half ? 1 : 0);
  return { full, half, empty };
}
