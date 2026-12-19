'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState, useMemo, useCallback, type CSSProperties } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
  Grid,
  List,
  Loader2,
  Tag,
} from 'lucide-react';
import { products, type HavenProduct } from '@/lib/mock-products';
import { getReviewStats } from '@/lib/reviews';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import { StarRating } from '@/components/ui/star-rating';
import { AddToCartButton as LoadingAddToCartButton } from '@/components/ui/loading-button';

function readSaved(): string[] {
  try {
    const raw = localStorage.getItem('haven-favorites');
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useSaved() {
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    const update = () => setSaved(readSaved());
    update();
    window.addEventListener('haven-saved', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('haven-saved', update);
      window.removeEventListener('storage', update);
    };
  }, []);
  function toggle(slug: string) {
    const current = readSaved();
    const next = current.includes(slug) ? current.filter((x) => x !== slug) : [...current, slug];
    try {
      localStorage.setItem('haven-favorites', JSON.stringify(next));
    } catch { }
    setSaved(next);
    window.dispatchEvent(new Event('haven-saved'));
  }
  return { saved, toggle };
}

export interface StoreCategorySummary {
  slug: string;
  title: string;
  description?: string | null;
  image?: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount?: number;
}

/** Fetches the live category taxonomy for header navigation and footer links. */
export function useStoreCategories() {
  const [categories, setCategories] = useState<StoreCategorySummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const response = await fetch('/api/categories', { cache: 'no-store' });
        const body = await response.json().catch(() => ({ }));
        if (cancelled) return;
        const list: StoreCategorySummary[] = Array.isArray(body.categories) ? body.categories : [];
        setCategories(list);
      } catch {
        /* keep the fallback nav */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return { categories, loading };
}

export function Favorite({ slug }: { slug: string }) {
  const { saved, toggle } = useSaved();
  const active = saved.includes(slug);
  return (
    <button
      type="button"
      className={`favorite ${active ? 'is-saved' : ''}`}
      aria-label={active ? 'حذف از علاقه‌مندی‌ها' : 'ذخیره در علاقه‌مندی‌ها'}
      aria-pressed={active}
      onClick={() => toggle(slug)}
    >
      <Heart size={18} fill={active ? 'currentColor' : 'none'} />
    </button>
  );
}

const EMPTY_CARD_RATING = { count: 0, average: 0 };

/** Client-side fallback category chips when no server taxonomy is provided. */
const storeCategoryFallback: StoreCategorySummary[] = [
  { slug: 'pants', title: 'شلوار', isActive: true, sortOrder: 1 },
  { slug: 'tees', title: 'تیشرت', isActive: true, sortOrder: 2 },
  { slug: 'tops', title: 'بلوز', isActive: true, sortOrder: 3 },
  { slug: 'sets', title: 'ست', isActive: true, sortOrder: 4 },
];

/** Reads review stats from localStorage after mount (zero-init avoids hydration mismatch). */
function useReviewStats(slug: string) {
  const [stats, setStats] = useState(EMPTY_CARD_RATING);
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

export function ProductCard({ product: p }: { product: HavenProduct }) {
  const rating = useReviewStats(p.slug);
  const availableVariants = (p.variants ?? []).filter((variant) => variant.stock > 0);
  // Only this product's own photos are used; when one fails the next shot in its
  // gallery is tried, and if all fail the tile stays empty instead of showing
  // another product's photo.
  const gallery = [p.image, ...p.gallery].filter(Boolean);
  const [imageIndex, setImageIndex] = useState(0);
  const imageSrc = gallery[imageIndex];
  useEffect(() => {
    setImageIndex(0);
  }, [p.slug]);
  const quickVariant = availableVariants[0];
  const basePrice = p.price ?? 0;
  const [selectedColor, setSelectedColor] = useState<string | null>(quickVariant?.colorHex ?? null);
  const selected = availableVariants.find((variant) => variant.colorHex === selectedColor);
  const displayPrice = basePrice > 0 && selected ? basePrice + (selected.priceDiff ?? 0) : basePrice;
  const hasPrice = displayPrice > 0;
  const isNew = p.badge === 'جدید' || p.badge === 'New';
  const oldPrice = p.oldPrice && hasPrice && p.oldPrice > displayPrice ? p.oldPrice : null;
  const off = oldPrice ? Math.round(((oldPrice - displayPrice) / oldPrice) * 100) : 0;

  return (
    <article className="product-card">
      <div className="product-image">
        <Link href={`/products/${p.slug}`} className="product-image-link" aria-label={p.name}>
          {imageSrc ? (
            <Image
              src={imageSrc}
              alt={p.name}
              loading="lazy"
              fill
              sizes="(max-width: 700px) 50vw, 25vw"
              onError={() => setImageIndex((current) => current + 1)}
            />
          ) : null}
        </Link>
        {isNew && <span className="product-badge product-badge--new"><Tag size={10} /> جدید</span>}
        {!isNew && <span className="product-badge">{p.badge}</span>}
        {off > 0 && <span className="product-off">{toPersianDigits(String(off))}٪</span>}
        <Favorite slug={p.slug} />
        {quickVariant && hasPrice ? (
          <Link href={`/products/${p.slug}`} className="quick-add" aria-label={`انتخاب سایز و مشاهده ${p.name}`}>
            <ShoppingBag size={17} aria-hidden="true" />
          </Link>
        ) : !quickVariant ? <span className="sold-out-badge">ناموجود</span> : null}
      </div>

      <div className="product-info">
        <span className="product-category">{p.category} زنانه</span>
        <h3>
          <Link href={`/products/${p.slug}`}>{p.name}</Link>
        </h3>

        {p.tag ? <p className="product-subtle">{p.tag}</p> : null}
        {rating.count > 0 ? (
          <div className="product-rating">
            <StarRating rating={rating.average} size={12} />
            <span>{toPersianDigits(rating.average.toFixed(1))}</span>
            <span>({toPersianDigits(rating.count)})</span>
          </div>
        ) : null}

        <div className="product-bottom">
          <div className={`product-price ${hasPrice ? '' : 'is-soon'}`}>
            {hasPrice ? (
              <>
                <strong>{formatToman(displayPrice)}</strong>
                {oldPrice ? <del>{formatToman(oldPrice)}</del> : null}
              </>
            ) : (
              <span>قیمت به‌زودی</span>
            )}
          </div>
          <div className="swatches" role="group" aria-label="رنگ‌های محصول">
            {p.color.slice(0, 4).map((color) => {
              const colorName = p.variants?.find((variant) => variant.colorHex === color)?.colorName;
              const inStock = availableVariants.some((variant) => variant.colorHex === color);
              return (
                <button
                  key={color}
                  type="button"
                  className="swatch"
                  style={{ '--swatch-color': color } as CSSProperties}
                  aria-label={`${colorName ? `انتخاب رنگ ${colorName}` : 'انتخاب رنگ'}${inStock ? '' : '، ناموجود'}`}
                  aria-pressed={selectedColor === color}
                  disabled={!inStock}
                  onClick={() => setSelectedColor(color)}
                />
              );
            })}
          </div>
        </div>
      </div>
    </article>
  );
}

const normalize = (value: string) =>
  value.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/\u200c/g, ' ').trim();

interface CatalogProps {
  query?: string;
  category?: string;
  pattern?: string;
  onlySaved?: boolean;
  catalogProducts?: HavenProduct[];
  categories?: StoreCategorySummary[];
}

export function Catalog({
  query = '',
  category = '',
  pattern = '',
  onlySaved = false,
  catalogProducts,
  categories,
}: CatalogProps) {
  const [term, setTerm] = useState(query);
  const [cat, setCat] = useState(category);
  const [pat, setPat] = useState(pattern);
  const [sort, setSort] = useState('default');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const { saved } = useSaved();

  useEffect(() => {
    setTerm(query);
    setCat(category);
    setPat(pattern);
  }, [query, category, pattern]);

  const source = useMemo(() => {
    return catalogProducts && catalogProducts.length > 0 ? catalogProducts : products;
  }, [catalogProducts]);

  const categoryOptions = useMemo(() => {
    return categories && categories.length > 0 ? categories : storeCategoryFallback;
  }, [categories]);

  const patternOptions = useMemo(() => ['راه‌راه', 'چهارخانه', 'ساده'], []);

  const visible = useMemo(() => {
    let result = source.filter(
      (product) =>
        (!cat || product.categorySlug === cat || product.category === cat) &&
        (!pat || product.badge === pat) &&
        (!onlySaved || saved.includes(product.slug)) &&
        normalize(product.name + ' ' + product.category + ' ' + product.badge).includes(normalize(term))
    );

    if (sort === 'name') result = [...result].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    if (sort === 'price-asc') result = [...result].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    if (sort === 'price-desc') result = [...result].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    if (sort === 'newest') result = [...result].sort((a, b) => (b as any).createdAt?.localeCompare((a as any).createdAt ?? '') ?? 0);

    return result;
  }, [source, cat, pat, onlySaved, saved, term, sort]);

  const activeFilters = useMemo(() => [
    cat
      ? {
          label: categoryOptions.find((item) => item.slug === cat || item.title === cat)?.title ?? cat,
          clear: () => setCat(''),
        }
      : null,
    pat ? { label: pat, clear: () => setPat('') } : null,
    term ? { label: `جستجو: «${term}»`, clear: () => setTerm('') } : null,
  ].filter(Boolean) as Array<{ label: string; clear: () => void }>, [cat, pat, term, categoryOptions]);

  const reset = useCallback(() => {
    setTerm('');
    setCat('');
    setPat('');
  }, []);

  const handleSortChange = useCallback((value: string) => {
    setSort(value);
  }, []);

  const handleViewModeChange = useCallback((mode: 'grid' | 'list') => {
    setViewMode(mode);
  }, []);

  return (
    <div className="catalog-layout">
      {filtersOpen && <button type="button" className="filters-backdrop" aria-label="بستن فیلترها" onClick={() => setFiltersOpen(false)} />}

      <aside className={`filters ${filtersOpen ? 'is-open' : ''}`} aria-label="فیلتر محصولات">
        <div className="filters-head">
          <h2>فیلترها</h2>
          <button type="button" className="icon-button filters-close" aria-label="بستن فیلترها" onClick={() => setFiltersOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <label className="filter-label" htmlFor="catalog-search">جستجوی محصول</label>
        <div className="filter-search">
          <Search size={16} />
          <input
            id="catalog-search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="نام محصول، رنگ یا طرح را بنویس…"
          />
        </div>

        <fieldset>
          <legend>دسته‌بندی</legend>
          <div className="filter-chips">
            <button type="button" className={!cat ? 'is-active' : ''} aria-pressed={!cat} onClick={() => setCat('')}>همه دسته‌ها</button>
            {categoryOptions.map((item) => (
              <button
                key={item.slug}
                type="button"
                className={cat === item.slug ? 'is-active' : ''}
                aria-pressed={cat === item.slug}
                onClick={() => setCat(item.slug)}
              >
                {item.title}
                {item.productCount !== undefined && (
                  <span className="filter-count">{toPersianDigits(item.productCount)}</span>
                )}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>طرح لباس</legend>
          <div className="filter-chips">
            <button type="button" className={!pat ? 'is-active' : ''} aria-pressed={!pat} onClick={() => setPat('')}>همه طرح‌ها</button>
            {patternOptions.map((item) => (
              <button key={item} type="button" className={pat === item ? 'is-active' : ''} aria-pressed={pat === item} onClick={() => setPat(item)}>
                {item}
              </button>
            ))}
          </div>
        </fieldset>

        <button type="button" className="text-link filter-reset" onClick={reset}>
          <X size={15} /> پاک کردن فیلترها
        </button>

        <button type="button" className="primary-button filters-apply" onClick={() => setFiltersOpen(false)}>
          دیدن {toPersianDigits(visible.length)} محصول
        </button>
      </aside>

      <section className="catalog-results">
        <div className="catalog-toolbar">
          <div className="catalog-toolbar-info">
            <strong role="status" aria-live="polite">{toPersianDigits(visible.length)} محصول</strong>
            {activeFilters.length > 0 && (
              <div className="active-filters">
                {activeFilters.map((filter) => (
                  <button key={filter.label} type="button" aria-label={`حذف فیلتر ${filter.label}`} onClick={filter.clear}>
                    {filter.label}
                    <X size={12} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="catalog-toolbar-actions">
            <button type="button" className="filter-toggle" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal size={16} />
              فیلترها
              {activeFilters.length > 0 && <b>{toPersianDigits(activeFilters.length)}</b>}
            </button>
            <div className="view-toggle" role="group" aria-label="حالت نمایش">
              <button
                type="button"
                className={viewMode === 'grid' ? 'is-active' : ''}
                onClick={() => handleViewModeChange('grid')}
                aria-label="نمای شبکه"
                aria-pressed={viewMode === 'grid'}
              >
                <Grid size={16} />
              </button>
              <button
                type="button"
                className={viewMode === 'list' ? 'is-active' : ''}
                onClick={() => handleViewModeChange('list')}
                aria-label="نمای لیست"
                aria-pressed={viewMode === 'list'}
              >
                <List size={16} />
              </button>
            </div>
            <label className="sort-select">
              <span>مرتب‌سازی</span>
              <select value={sort} onChange={(event) => handleSortChange(event.target.value)}>
                <option value="default">چیدمان فروشگاه</option>
                <option value="name">نام محصول</option>
                <option value="price-asc">ارزان‌ترین</option>
                <option value="price-desc">گران‌ترین</option>
                <option value="newest">جدیدترین</option>
              </select>
            </label>
          </div>
        </div>

        {visible.length ? (
          <div className={`product-grid catalog-grid ${viewMode === 'list' ? 'catalog-grid--list' : ''}`}>
            {visible.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon"><Search size={26} /></div>
            <h2>{onlySaved ? 'هنوز انتخابی اینجا نیست' : 'محصولی پیدا نشد'}</h2>
            <p>
              {onlySaved
                ? 'روی قلب هر محصول بزن تا مدل‌های دلخواهت اینجا ذخیره شوند.'
                : term
                  ? `برای «${term}» نتیجه‌ای پیدا نکردیم. عبارت دیگری بنویس یا فیلترها را عوض کن.`
                  : 'عبارت دیگری جستجو کن یا فیلترها را تغییر بده.'}
            </p>
            <Link href="/products" className="primary-button">
              دیدن همه محصولات
              <ArrowLeft size={16} />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

export function ProductGallery({ product: p }: { product: HavenProduct }) {
  const images = [...new Set([p.image, ...p.gallery].filter(Boolean))];
  const [index, setIndex] = useState(0);
  const active = images[index] ?? p.image;

  const move = (direction: number) => {
    setIndex((current) => (current + direction + images.length) % images.length);
  };

  return (
    <div className="gallery">
      <div className="gallery-stage">
        <Image className="gallery-main" src={active} alt={p.name} fill sizes="100%" />
        {images.length > 1 && (
          <>
            <button type="button" className="gallery-nav prev" aria-label="تصویر قبلی" onClick={() => move(-1)}>
              <ChevronRight size={20} />
            </button>
            <button type="button" className="gallery-nav next" aria-label="تصویر بعدی" onClick={() => move(1)}>
              <ChevronLeft size={20} />
            </button>
            <span className="gallery-count">
              {toPersianDigits(index + 1)} / {toPersianDigits(images.length)}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="gallery-thumbs">
          {images.map((src, imageIndex) => (
            <button
              key={src}
              type="button"
              aria-label={`دیدن عکس ${toPersianDigits(imageIndex + 1)} از ${p.name}`}
              aria-pressed={index === imageIndex}
              onClick={() => setIndex(imageIndex)}
            >
              <Image src={src} alt="" width={72} height={90} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export type CartItem = {
  variantId: string;
  quantity: number;
  unitPrice: number;
  name: string;
  image: string;
  slug: string;
  colorHex: string;
  colorName?: string;
  size: string;
};

const CART_STORAGE_KEY = 'haven-cart';

function readCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);
  useEffect(() => {
    const read = () => setItems(readCart());
    read();
    window.addEventListener('haven-cart', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('haven-cart', read);
      window.removeEventListener('storage', read);
    };
  }, []);
  const persist = (next: CartItem[]) => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
    } catch { }
    window.dispatchEvent(new Event('haven-cart'));
  };
  const addItem = (item: CartItem) => {
    const next = items.some((x) => x.variantId === item.variantId)
      ? items.map((x) =>
        x.variantId === item.variantId ? { ...x, quantity: Math.min(100, x.quantity + item.quantity) } : x
      )
      : [...items, item];
    persist(next);
    setItems(next);
  };
  const setQuantity = (variantId: string, quantity: number) => {
    const next =
      quantity <= 0
        ? items.filter((x) => x.variantId !== variantId)
        : items.map((x) => (x.variantId === variantId ? { ...x, quantity: Math.min(100, quantity) } : x));
    persist(next);
    setItems(next);
  };
  const removeItem = (variantId: string) => {
    const next = items.filter((x) => x.variantId !== variantId);
    persist(next);
    setItems(next);
  };
  const clearCart = () => {
    persist([]);
    setItems([]);
  };
  return { items, addItem, setQuantity, removeItem, clearCart };
}

export function AddToCartButton({
  product,
  variantId,
  colorHex,
  size,
  quantity = 1,
  className = '',
  ...props
}: {
  product: HavenProduct;
  variantId?: string;
  colorHex?: string;
  size?: string;
  quantity?: number;
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { addItem } = useCart();
  const [loading, setLoading] = useState(false);
  const resolved = variantId
    ? product.variants?.find((variant) => variant.id === variantId)
    : product.variants?.find(
      (variant) => (!colorHex || variant.colorHex === colorHex) && (!size || variant.size === size)
    );
  // When the shopper picked a specific variant, only that variant may be added.
  const variant = resolved && resolved.stock > 0
    ? resolved
    : variantId
      ? undefined
      : product.variants?.find((item) => item.stock > 0) ?? undefined;

  const handleClick = async () => {
    if (!variant || loading) return;
    setLoading(true);
    addItem({
      variantId: variant.id,
      quantity: Math.max(1, Math.min(20, quantity)),
      unitPrice: (product.price ?? 0) + (variant.priceDiff ?? 0),
      name: product.name,
      image: product.image,
      slug: product.slug,
      colorHex: variant.colorHex,
      colorName: variant.colorName,
      size: variant.size,
    });
    await new Promise(resolve => setTimeout(resolve, 300));
    setLoading(false);
  };

  const soldOut = (product.price ?? 0) > 0;
  const label = variant
    ? 'افزودن به سبد خرید'
    : soldOut
      ? 'فعلاً ناموجود'
      : 'به‌زودی قابل سفارش';

  return (
    <LoadingAddToCartButton
      loading={loading}
      onClick={handleClick}
      disabled={!variant}
      className={className}
      {...props}
    >
      {label}
    </LoadingAddToCartButton>
  );
}