'use client';

import { Star, StarHalf } from '@/components/ui/hugeicons';
import { starsOf } from '@/lib/star-math';
import { toPersianDigits } from '@/lib/iranian/currency';

export { starsOf };

export function StarRating({ rating, size = 16, className = '' }: { rating: number; size?: number; className?: string }) {
  const { full, half, empty } = starsOf(rating);
  return (
    <div className={`flex items-center gap-1 ${className}`} role="img" aria-label={`امتیاز ${toPersianDigits(rating.toFixed(1))} از ۵`}>
      {[...Array(full)].map((_, i) => (
        <Star key={i} size={size} fill="var(--accent, #bc264b)" stroke="var(--accent, #bc264b)" aria-hidden="true" />
      ))}
      {half && <StarHalf key="half" size={size} fill="var(--accent, #bc264b)" stroke="var(--accent, #bc264b)" aria-hidden="true" />}
      {[...Array(empty)].map((_, i) => (
        <Star key={`e${i}`} size={size} stroke="var(--muted, #777b85)" aria-hidden="true" />
      ))}
      <span className="sr-only">{toPersianDigits(rating.toFixed(1))} از ۵ ستاره</span>
    </div>
  );
}
