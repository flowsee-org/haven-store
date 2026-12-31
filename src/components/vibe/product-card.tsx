'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeftRight, Heart, Plus } from '@/components/ui/hugeicons';
import { QuickAddSheet } from '@/components/ui/retail-client';
import { StarRating } from '@/components/ui/star-rating';
import { useCompare } from '@/lib/client/compare';
import { useSaved } from '@/lib/client/favorites';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import { getReviewStats } from '@/lib/reviews';
import type { HavenProduct } from '@/lib/mock-products';

const EMPTY_RATING = { count: 0, average: 0 };

function useReviewStats(slug: string) {
  const [stats, setStats] = useState(EMPTY_RATING);
  useEffect(() => {
    const read = () => {
      const next = getReviewStats(slug);
      setStats({ count: next.count, average: next.average });
    };
    read();
    window.addEventListener('haven-reviews', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('haven-reviews', read);
      window.removeEventListener('storage', read);
    };
  }, [slug]);
  return stats;
}

/**
 * VibeKit product tile (product-grid block) shared by the homepage, catalog
 * and related products. It follows the design-system card: a framed image
 * with its badge, saved/compare circles and sold-out overlay, then the name,
 * rating, toman price and quick-add at the bottom. Shopping behaviour
 * (favourites, quick-add sheet, image fallback, prices and ratings) is kept.
 */
export function VibeProductCard({ product: p }: { product: HavenProduct }) {
  const { saved, toggle } = useSaved();
  const { slugs: compareSlugs, toggle: toggleCompare, isFull: compareFull } = useCompare();
  const rating = useReviewStats(p.slug);
  const gallery = [p.image, ...p.gallery].filter(Boolean);
  const [imageIndex, setImageIndex] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savedTick, setSavedTick] = useState(0);

  useEffect(() => {
    setImageIndex(0);
  }, [p.slug]);

  const imageSrc = gallery[imageIndex];
  const basePrice = p.price ?? 0;
  const hasPrice = basePrice > 0;
  const availableVariants = (p.variants ?? []).filter((variant) => variant.stock > 0);
  const soldOut = hasPrice && availableVariants.length === 0;
  const isNew = p.badge === 'جدید' || p.badge === 'New';
  const oldPrice = p.oldPrice && hasPrice && p.oldPrice > basePrice ? p.oldPrice : null;
  const off = oldPrice ? Math.round(((oldPrice - basePrice) / oldPrice) * 100) : 0;
  const active = saved.includes(p.slug);
  const comparing = compareSlugs.includes(p.slug);
  const compareBlocked = !comparing && compareFull;

  const toggleSaved = () => {
    if (!active) setSavedTick((tick) => tick + 1);
    void toggle(p.slug);
  };

  const handleCompare = () => {
    if (comparing || !compareFull) toggleCompare(p.slug);
  };

  return (
    <article className="vk-product-card">
      <div className="vk-pcard-media">
        <Link href={`/products/${p.slug}`} className="vk-pcard-link" aria-label={p.name}>
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={p.name}
              loading="lazy"
              fill
              sizes="(max-width: 700px) 50vw, (max-width: 1040px) 33vw, 25vw"
              onError={() => setImageIndex((current) => current + 1)}
            />
          ) : null}
        </Link>

        {(isNew || p.badge) ? (
          <span className={`vk-pcard-badge${isNew ? ' is-new' : ''}`}>{isNew ? 'جدید' : p.badge}</span>
        ) : null}
        {off > 0 ? <span className="vk-pcard-off">{toPersianDigits(off)}٪</span> : null}
        {soldOut ? (
          <span className="vk-pcard-soldout">
            <span>ناموجود</span>
          </span>
        ) : null}

        <div className="vk-pcard-actions">
          <button
            type="button"
            className={`vk-pcard-iconbtn vk-pcard-fav${active ? ' is-saved' : ''}`}
            aria-label={active ? 'حذف از علاقه‌مندی‌ها' : 'ذخیره در علاقه‌مندی‌ها'}
            aria-pressed={active}
            onClick={toggleSaved}
          >
            <Heart
              key={savedTick}
              size={17}
              fill={active ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            className={`vk-pcard-iconbtn vk-pcard-compare${comparing ? ' is-active' : ''}${compareBlocked ? ' is-blocked' : ''}`}
            aria-label={comparing ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
            aria-pressed={comparing}
            aria-disabled={compareBlocked || undefined}
            title={
              comparing
                ? 'حذف از مقایسه'
                : compareBlocked
                  ? 'حداکثر سه محصول را می‌توان مقایسه کرد'
                  : 'افزودن به مقایسه'
            }
            onClick={handleCompare}
          >
            <ArrowLeftRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="vk-pcard-body">
        <span className="vk-pcard-cat">{p.category}</span>
        <h3 className="vk-pcard-title">
          <Link href={`/products/${p.slug}`}>{p.name}</Link>
        </h3>

        {rating.count > 0 ? (
          <div className="vk-pcard-rating">
            <StarRating rating={rating.average} size={11} />
            <span>{toPersianDigits(rating.average.toFixed(1))}</span>
            <span>({toPersianDigits(rating.count)})</span>
          </div>
        ) : null}

        <div className="vk-pcard-foot">
          <div className={`vk-pcard-price${hasPrice ? '' : ' is-soon'}`}>
            {hasPrice ? (
              <>
                <strong>{formatToman(basePrice)}</strong>
                {oldPrice ? <del>{formatToman(oldPrice)}</del> : null}
              </>
            ) : (
              <span>قیمت به‌زودی</span>
            )}
          </div>
          {hasPrice && !soldOut ? (
            <button
              type="button"
              className="vk-pcard-add"
              aria-label={`خرید سریع ${p.name}`}
              onClick={() => setSheetOpen(true)}
            >
              <Plus size={18} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      {sheetOpen ? <QuickAddSheet product={p} onClose={() => setSheetOpen(false)} /> : null}
    </article>
  );
}
