'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowLeftRight, Shirt, ShoppingBag, X } from '@/components/ui/hugeicons';
import { StarRating } from '@/components/ui/star-rating';
import { QuickAddSheet } from '@/components/ui/retail-client';
import { MAX_COMPARE, useCompare } from '@/lib/client/compare';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import { getReviewStats } from '@/lib/reviews';
import { products as fallbackProducts, type HavenProduct } from '@/lib/mock-products';

const EMPTY_RATING = { count: 0, average: 0 };
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'Free'];
const MATERIAL_BY_CATEGORY: Record<string, string> = {
  شلوار: 'پارچه‌ی نخی سبک و خنک',
  تیشرت: 'پارچه‌ی نخی نرم',
  بلوز: 'پارچه‌ی نرم و سبک',
  ست: 'پارچه‌ی نخی سبک',
};

function useCompareRating(slug: string) {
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

function sortSizes(sizes: string[]): string[] {
  return [...sizes].sort((a, b) => {
    const aIndex = SIZE_ORDER.findIndex((item) => item.toLowerCase() === a.toLowerCase());
    const bIndex = SIZE_ORDER.findIndex((item) => item.toLowerCase() === b.toLowerCase());
    if (aIndex === -1 && bIndex === -1) return a.localeCompare(b, 'fa');
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
}

function colorEntries(product: HavenProduct): Array<[string, string]> {
  const colors = new Map<string, string>();
  for (const variant of product.variants ?? []) {
    if (variant.colorHex && !colors.has(variant.colorHex)) {
      colors.set(variant.colorHex, variant.colorName || variant.colorHex);
    }
  }
  if (colors.size === 0) {
    for (const hex of product.color ?? []) {
      if (hex && !colors.has(hex)) colors.set(hex, hex);
    }
  }
  return Array.from(colors.entries());
}

function productMaterial(product: HavenProduct): string {
  const tag = product.tag?.trim();
  if (tag) return tag;
  return MATERIAL_BY_CATEGORY[product.category] ?? 'پارچه‌ی نرم و سبک';
}

function CompareCard({
  product,
  index,
  onRemove,
}: {
  product: HavenProduct;
  index: number;
  onRemove: (slug: string) => void;
}) {
  const rating = useCompareRating(product.slug);
  const [sheetOpen, setSheetOpen] = useState(false);

  const variants = product.variants ?? [];
  const availableVariants = variants.filter((variant) => variant.stock > 0);
  const basePrice = product.price ?? 0;
  const hasPrice = basePrice > 0;
  const unavailable = !hasPrice || availableVariants.length === 0;
  const oldPrice = product.oldPrice && hasPrice && product.oldPrice > basePrice ? product.oldPrice : null;
  const sizes = sortSizes(
    Array.from(new Set(availableVariants.map((variant) => variant.size.trim()).filter(Boolean)))
  );
  const colors = colorEntries(product);

  return (
    <article
      className={`vk-cmp-card${unavailable ? ' is-unavailable' : ''}`}
      style={{ '--vk-delay': `${Math.min(index, 4) * 70}ms` } as CSSProperties}
    >
      <div className="vk-cmp-media">
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 760px) 78vw, 340px"
          />
        ) : null}
        <button
          type="button"
          className="vk-cmp-remove"
          aria-label={`حذف ${product.name} از مقایسه`}
          onClick={() => onRemove(product.slug)}
        >
          <X size={17} aria-hidden="true" />
        </button>
      </div>

      <div className="vk-cmp-body">
        <span className="vk-cmp-category">{product.category}</span>
        <h2 className="vk-cmp-name">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h2>

        <div className={`vk-cmp-price${hasPrice ? '' : ' is-soon'}`}>
          {hasPrice ? (
            <>
              <strong>{formatToman(basePrice)}</strong>
              {oldPrice ? <del>{formatToman(oldPrice)}</del> : null}
            </>
          ) : (
            <span>قیمت به‌زودی</span>
          )}
        </div>

        <div className="vk-cmp-rows">
          <div className="vk-cmp-row vk-cmp-row--colors">
            <span className="vk-cmp-row-label">رنگ‌ها</span>
            {colors.length > 0 ? (
              <div className="vk-cmp-row-value vk-cmp-colors">
                <span className="vk-cmp-swatches">
                  {colors.map(([hex, name]) => (
                    <span
                      key={hex}
                      className="vk-cmp-swatch"
                      style={{ '--vk-swatch': hex } as CSSProperties}
                      title={name}
                      role="img"
                      aria-label={`رنگ ${name}`}
                    >
                      <i aria-hidden="true" />
                    </span>
                  ))}
                </span>
                <span className="vk-cmp-color-names">{colors.map(([, name]) => name).join('، ')}</span>
              </div>
            ) : (
              <span className="vk-cmp-row-value is-muted">رنگ‌بندی ثبت نشده</span>
            )}
          </div>

          <div className="vk-cmp-row vk-cmp-row--sizes">
            <span className="vk-cmp-row-label">سایزهای موجود</span>
            {sizes.length > 0 ? (
              <div className="vk-cmp-row-value vk-cmp-sizes">
                {sizes.map((size) => (
                  <span key={size} className="vk-cmp-size">
                    {size}
                  </span>
                ))}
              </div>
            ) : (
              <span className="vk-cmp-row-value is-muted">ناموجود</span>
            )}
          </div>

          <div className="vk-cmp-row vk-cmp-row--material">
            <span className="vk-cmp-row-label">جنس</span>
            <p className="vk-cmp-row-value vk-cmp-material">{productMaterial(product)}</p>
          </div>

          <div className="vk-cmp-row vk-cmp-row--rating">
            <span className="vk-cmp-row-label">امتیاز</span>
            {rating.count > 0 ? (
              <div className="vk-cmp-row-value vk-cmp-rating">
                <StarRating rating={rating.average} size={13} />
                <strong>{toPersianDigits(rating.average.toFixed(1))}</strong>
                <span>({toPersianDigits(rating.count)} نظر)</span>
              </div>
            ) : (
              <span className="vk-cmp-row-value is-muted">هنوز نظری ثبت نشده</span>
            )}
          </div>
        </div>

        <button
          type="button"
          className="vk-cmp-add"
          disabled={unavailable}
          onClick={() => setSheetOpen(true)}
        >
          <ShoppingBag size={17} aria-hidden="true" />
          {unavailable ? (hasPrice ? 'ناموجود' : 'به‌زودی') : 'افزودن به سبد خرید'}
        </button>
      </div>

      {sheetOpen ? <QuickAddSheet product={product} onClose={() => setSheetOpen(false)} /> : null}
    </article>
  );
}

function CompareEmpty() {
  return (
    <section className="vk-cmp-empty" aria-labelledby="compare-empty-title">
      <span className="vk-cmp-empty-art" aria-hidden="true">
        <Shirt size={42} strokeWidth={1.6} />
        <Shirt size={42} strokeWidth={1.6} />
      </span>
      <h2 id="compare-empty-title">هنوز محصولی برای مقایسه انتخاب نکرده‌ای</h2>
      <p>
        از کارت هر محصول یا صفحه‌اش «افزودن به مقایسه» را بزن؛ تا سه محصول را می‌توانی کنار هم ببینی.
      </p>
      <Link href="/products" className="vk-pill vk-pill--solid vk-cmp-empty-cta">
        رفتن به فروشگاه
        <ArrowLeft size={15} aria-hidden="true" />
      </Link>
    </section>
  );
}

/** Side-by-side product comparison page. */
export function CompareView({ catalogProducts }: { catalogProducts: HavenProduct[] }) {
  const { slugs, remove } = useCompare();

  const products = useMemo(() => {
    const source = catalogProducts.length > 0 ? catalogProducts : fallbackProducts;
    const bySlug = new Map<string, HavenProduct>();
    for (const product of source) bySlug.set(product.slug, product);
    for (const product of fallbackProducts) {
      if (!bySlug.has(product.slug)) bySlug.set(product.slug, product);
    }
    return slugs
      .map((slug) => bySlug.get(slug))
      .filter((product): product is HavenProduct => Boolean(product));
  }, [catalogProducts, slugs]);

  return (
    <main id="main" className="section-shell vk-compare-page">
      <header className="vk-cmp-head">
        <div className="vk-cmp-title-pill">
          <span className="vk-cmp-title-icon" aria-hidden="true">
            <ArrowLeftRight size={19} />
          </span>
          <h1>مقایسهٔ محصولات</h1>
        </div>
        <div className="vk-cmp-counter" role="status" aria-live="polite">
          <span>انتخاب‌شده</span>
          <b>
            {toPersianDigits(products.length)} از {toPersianDigits(MAX_COMPARE)}
          </b>
        </div>
      </header>

      {products.length === 0 ? (
        <CompareEmpty />
      ) : (
        <>
          <p className="vk-cmp-lead">
            {products.length === 1
              ? 'برای مقایسه، یک محصول دیگر هم از فروشگاه اضافه کن.'
              : 'ویژگی‌های مهم را کنار هم ببین و راحت‌تر انتخاب کن.'}
          </p>
          <div
            className="vk-cmp-board"
            style={{ '--vk-cmp-count': products.length } as CSSProperties}
          >
            {products.map((product, index) => (
              <CompareCard key={product.slug} product={product} index={index} onRemove={remove} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
