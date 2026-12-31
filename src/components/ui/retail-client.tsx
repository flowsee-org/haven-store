'use client';

import Link from 'next/link';
import Image from 'next/image';
import { createPortal } from 'react-dom';
import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Plus,
  Search,
  SlidersHorizontal,
  X,
  Grid,
  List,
  Loader2,
} from '@/components/ui/hugeicons';
import { products, type HavenProduct } from '@/lib/mock-products';
import { getReviewStats } from '@/lib/reviews';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import { StarRating } from '@/components/ui/star-rating';
import { AddToCartButton as LoadingAddToCartButton } from '@/components/ui/loading-button';
import { Button as VibeButton } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useSaved } from '@/lib/client/favorites';
import { useSession } from '@/components/ui/auth-modal';
import { cartLineLimit, mergeCartItems, normalizeCartItems, type CartItem } from '@/lib/cart';

export { useSaved, cartLineLimit };
export type { CartItem };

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
    <VibeButton
      variant="ghost"
      size="icon"
      className={`favorite ${active ? 'is-saved' : ''}`}
      aria-label={active ? 'حذف از علاقه‌مندی‌ها' : 'ذخیره در علاقه‌مندی‌ها'}
      aria-pressed={active}
      onClick={() => toggle(slug)}
    >
      <Heart size={18} fill={active ? 'currentColor' : 'none'} />
    </VibeButton>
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
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    setImageIndex(0);
  }, [p.slug]);
  const basePrice = p.price ?? 0;
  const hasPrice = basePrice > 0;
  const soldOut = hasPrice && availableVariants.length === 0;
  const isNew = p.badge === 'جدید' || p.badge === 'New';
  const oldPrice = p.oldPrice && hasPrice && p.oldPrice > basePrice ? p.oldPrice : null;
  const off = oldPrice ? Math.round(((oldPrice - basePrice) / oldPrice) * 100) : 0;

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
        {isNew ? (
          <span className="product-badge product-badge--new">جدید</span>
        ) : p.badge ? (
          <span className="product-badge">{p.badge}</span>
        ) : null}
        {off > 0 && <span className="product-off">{toPersianDigits(off)}٪</span>}
        {soldOut && <span className="sold-out-badge">ناموجود</span>}
        <Favorite slug={p.slug} />
      </div>

      <div className="product-info">
        <span className="product-category">{p.category}</span>
        <h3>
          <Link href={`/products/${p.slug}`}>{p.name}</Link>
        </h3>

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
                <strong>{formatToman(basePrice)}</strong>
                {oldPrice ? <del>{formatToman(oldPrice)}</del> : null}
              </>
            ) : (
              <span>قیمت به‌زودی</span>
            )}
          </div>
          {hasPrice && !soldOut ? (
            <VibeButton
              variant="ghost"
              size="icon"
              className="card-add"
              aria-label={`خرید سریع ${p.name}`}
              onClick={() => setSheetOpen(true)}
            >
              <Plus size={17} aria-hidden="true" />
            </VibeButton>
          ) : null}
        </div>
      </div>

      {sheetOpen && <QuickAddSheet product={p} onClose={() => setSheetOpen(false)} />}
    </article>
  );
}

/** Tells every shell on the page that something was just added to the cart. */
export function notifyCartAdded(name: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('haven-cart-added', { detail: { name } }));
}

/**
 * Quick add sheet: pick the colour and size and drop the item into the cart
 * without leaving the listing. Rendered into the document body so no card
 * transform can trap the fixed overlay.
 */
export function QuickAddSheet({ product: p, onClose }: { product: HavenProduct; onClose: () => void }) {
  const { addItem } = useCart();
  const variants = p.variants ?? [];
  const colors = Array.from(new Set(variants.map((variant) => variant.colorHex).filter(Boolean)));
  const [colorHex, setColorHex] = useState<string | null>(colors[0] ?? null);
  const colorVariants = variants.filter((variant) => !colorHex || variant.colorHex === colorHex);
  const sizes = Array.from(new Set(colorVariants.map((variant) => variant.size).filter(Boolean)));
  const [size, setSize] = useState<string | null>(
    (colorVariants.find((variant) => variant.stock > 0) ?? colorVariants[0])?.size ?? null
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const variant = variants.find(
    (item) => (!colorHex || item.colorHex === colorHex) && (!size || item.size === size)
  );
  const basePrice = p.price ?? 0;
  const price = basePrice + (variant?.priceDiff ?? 0);
  const stock = variant?.stock ?? 0;
  const canAdd = Boolean(variant) && stock > 0 && basePrice > 0;
  const selectedColorName = variants.find((item) => item.colorHex === colorHex)?.colorName;

  const selectColor = (nextColor: string) => {
    setColorHex(nextColor);
    const nextVariants = variants.filter((item) => item.colorHex === nextColor);
    const nextSizes = nextVariants.map((item) => item.size).filter(Boolean);
    if (!nextSizes.includes(size ?? '')) {
      const firstAvailable = nextVariants.find((item) => item.stock > 0) ?? nextVariants[0];
      setSize(firstAvailable?.size ?? null);
    }
  };

  const add = () => {
    if (!variant || stock <= 0) return;
    addItem({
      variantId: variant.id,
      quantity: 1,
      unitPrice: price,
      name: p.name,
      image: p.image,
      slug: p.slug,
      colorHex: variant.colorHex,
      colorName: variant.colorName,
      size: variant.size,
      stock: variant.stock,
    });
    notifyCartAdded(p.name);
    onClose();
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="vk-quick" role="dialog" aria-modal="true" aria-label={`خرید سریع ${p.name}`}>
      <button type="button" className="vk-quick-backdrop" aria-label="بستن پنجره" onClick={onClose} />
      <div className="vk-quick-panel">
        <div className="vk-quick-head">
          <div className="vk-quick-product">
            <span className="vk-quick-img">
              {p.image ? <Image src={p.image} alt="" fill sizes="64px" /> : null}
            </span>
            <span className="vk-quick-copy">
              <small>{p.category}</small>
              <strong>{p.name}</strong>
            </span>
          </div>
          <button type="button" className="vk-quick-close" aria-label="بستن" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="vk-quick-body">
          {colors.length > 0 && (
            <div className="vk-option-group" role="group" aria-label={`رنگ${selectedColorName ? `: ${selectedColorName}` : ''}`}>
              <div className="vk-option-head">
                <span className="vk-option-label">رنگ</span>
                {selectedColorName ? <span className="vk-option-value">{selectedColorName}</span> : null}
              </div>
              <div className="vk-color-row">
                {colors.map((color) => {
                  const colorName = variants.find((item) => item.colorHex === color)?.colorName;
                  return (
                    <button
                      key={color}
                      type="button"
                      className={`vk-color-btn${colorHex === color ? ' is-selected' : ''}`}
                      aria-label={colorName ? `انتخاب رنگ ${colorName}` : 'انتخاب رنگ'}
                      aria-pressed={colorHex === color}
                      onClick={() => selectColor(color)}
                    >
                      <i style={{ background: color }} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {sizes.length > 0 && (
            <div className="vk-option-group" role="group" aria-label={`سایز${size ? `: ${size}` : ''}`}>
              <div className="vk-option-head">
                <span className="vk-option-label">سایز</span>
                <span className="vk-option-value">{size ?? 'انتخاب کن'}</span>
              </div>
              <div className="vk-size-row">
                {sizes.map((item) => {
                  const sizeVariant = variants.find(
                    (variantItem) =>
                      variantItem.size === item && (!colorHex || variantItem.colorHex === colorHex)
                  );
                  const outOfStock = (sizeVariant?.stock ?? 0) <= 0;
                  return (
                    <button
                      key={item}
                      type="button"
                      className={`vk-size-btn${size === item ? ' is-selected' : ''}${outOfStock ? ' is-out' : ''}`}
                      aria-label={outOfStock ? `سایز ${item}، ناموجود` : `انتخاب سایز ${item}`}
                      aria-pressed={size === item}
                      disabled={outOfStock}
                      onClick={() => setSize(item)}
                    >
                      <span>{item}</span>
                      {outOfStock ? <small>ناموجود</small> : null}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="vk-quick-foot">
          <div className="vk-quick-price">
            <span>{canAdd ? 'قیمت' : 'وضعیت'}</span>
            <strong>{canAdd ? formatToman(price) : stock <= 0 ? 'این سایز ناموجود است' : 'قیمت به‌زودی'}</strong>
          </div>
          <button type="button" className="vk-buy-add vk-quick-add" disabled={!canAdd} onClick={add}>
            افزودن به سبد خرید
          </button>
        </div>
      </div>
    </div>,
    document.body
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
    if (sort === 'newest') result = [...result].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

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
          <VibeButton variant="ghost" size="icon" className="icon-button filters-close" aria-label="بستن فیلترها" onClick={() => setFiltersOpen(false)}>
            <X size={20} />
          </VibeButton>
        </div>

        <label className="filter-label" htmlFor="catalog-search">جستجوی محصول</label>
        <div className="filter-search">
          <Search size={16} />
          <Input
            id="catalog-search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="نام محصول، رنگ یا طرح را بنویس…"
          />
        </div>

        <fieldset>
          <legend>دسته‌بندی</legend>
          <div className="filter-chips">
            <VibeButton variant="ghost" size="sm" className={!cat ? 'is-active' : ''} aria-pressed={!cat} onClick={() => setCat('')}>همه دسته‌ها</VibeButton>
            {categoryOptions.map((item) => (
              <VibeButton
                key={item.slug}
                variant="ghost"
                size="sm"
                className={cat === item.slug ? 'is-active' : ''}
                aria-pressed={cat === item.slug}
                onClick={() => setCat(item.slug)}
              >
                {item.title}
                {item.productCount !== undefined && (
                  <span className="filter-count">{toPersianDigits(item.productCount)}</span>
                )}
              </VibeButton>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>طرح لباس</legend>
          <div className="filter-chips">
            <VibeButton variant="ghost" size="sm" className={!pat ? 'is-active' : ''} aria-pressed={!pat} onClick={() => setPat('')}>همه طرح‌ها</VibeButton>
            {patternOptions.map((item) => (
              <VibeButton key={item} variant="ghost" size="sm" className={pat === item ? 'is-active' : ''} aria-pressed={pat === item} onClick={() => setPat(item)}>
                {item}
              </VibeButton>
            ))}
          </div>
        </fieldset>

        <VibeButton
          variant="ghost"
          size="sm"
          type="button"
          className="text-link filter-reset h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
          onClick={reset}
        >
          <X size={15} /> پاک کردن فیلترها
        </VibeButton>

        <VibeButton variant="default" className="primary-button filters-apply" onClick={() => setFiltersOpen(false)}>
          دیدن {toPersianDigits(visible.length)} محصول
        </VibeButton>
      </aside>

      <section className="catalog-results">
        <div className="catalog-toolbar">
          <div className="catalog-toolbar-info">
            <strong role="status" aria-live="polite">{toPersianDigits(visible.length)} محصول</strong>
            {activeFilters.length > 0 && (
              <div className="active-filters">
                {activeFilters.map((filter) => (
                  <VibeButton
                    key={filter.label}
                    variant="ghost"
                    size="sm"
                    type="button"
                    className="h-auto min-h-0 rounded-full px-2.5 py-1 font-medium hover:bg-[var(--accent-soft)] hover:text-[var(--accent-strong)] active:scale-100"
                    aria-label={`حذف فیلتر ${filter.label}`}
                    onClick={filter.clear}
                  >
                    {filter.label}
                    <X size={12} />
                  </VibeButton>
                ))}
              </div>
            )}
          </div>

          <div className="catalog-toolbar-actions">
            <VibeButton variant="ghost" size="sm" className="filter-toggle" onClick={() => setFiltersOpen(true)}>
              <SlidersHorizontal size={16} />
              فیلترها
              {activeFilters.length > 0 && <b>{toPersianDigits(activeFilters.length)}</b>}
            </VibeButton>
            <div className="view-toggle" role="group" aria-label="حالت نمایش">
              <VibeButton
                variant="ghost"
                size="icon"
                className={viewMode === 'grid' ? 'is-active' : ''}
                onClick={() => handleViewModeChange('grid')}
                aria-label="نمای شبکه"
                aria-pressed={viewMode === 'grid'}
              >
                <Grid size={16} />
              </VibeButton>
              <VibeButton
                variant="ghost"
                size="icon"
                className={viewMode === 'list' ? 'is-active' : ''}
                onClick={() => handleViewModeChange('list')}
                aria-label="نمای لیست"
                aria-pressed={viewMode === 'list'}
              >
                <List size={16} />
              </VibeButton>
            </div>
            <label className="sort-select">
              <span>مرتب‌سازی</span>
              <Select
                value={sort}
                onChange={(event) => handleSortChange(event.target.value)}
                className="w-44"
                options={[
                  { value: 'default', label: 'چیدمان فروشگاه' },
                  { value: 'name', label: 'نام محصول' },
                  { value: 'price-asc', label: 'ارزان‌ترین' },
                  { value: 'price-desc', label: 'گران‌ترین' },
                  { value: 'newest', label: 'جدیدترین' },
                ]}
              />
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
            <VibeButton variant="ghost" size="icon" className="gallery-nav prev" aria-label="تصویر قبلی" onClick={() => move(-1)}>
              <ChevronRight size={20} />
            </VibeButton>
            <VibeButton variant="ghost" size="icon" className="gallery-nav next" aria-label="تصویر بعدی" onClick={() => move(1)}>
              <ChevronLeft size={20} />
            </VibeButton>
            <span className="gallery-count">
              {toPersianDigits(index + 1)} از {toPersianDigits(images.length)}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="gallery-thumbs">
          {images.map((src, imageIndex) => (
            <VibeButton
              key={src}
              variant="ghost"
              size="icon"
              className="gallery-thumb"
              aria-label={`دیدن عکس ${toPersianDigits(imageIndex + 1)} از ${p.name}`}
              aria-pressed={index === imageIndex}
              onClick={() => setIndex(imageIndex)}
            >
              <Image src={src} alt="" width={72} height={90} />
            </VibeButton>
          ))}
        </div>
      )}
    </div>
  );
}

const CART_STORAGE_KEY = 'haven-cart';
const CART_ACCOUNT_KEY = 'haven-cart-account';
type CartListener = (items: CartItem[]) => void;
type CartMutation = (items: CartItem[]) => CartItem[];

let cachedCart: CartItem[] = [];
let cartHydrated = false;
let activeCartPhone: string | null = null;
let syncedCartPhone: string | null | undefined = undefined;
let cartSyncInFlight: Promise<void> | null = null;
let syncingCartPhone: string | null = null;
let accountCartSyncEnabled = false;
let pendingCartMutations: CartMutation[] = [];
let accountCartWrites: Promise<void> = Promise.resolve();
const cartListeners = new Set<CartListener>();

function readCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    return normalizeCartItems(raw ? JSON.parse(raw) : []);
  } catch {
    return [];
  }
}

function publishCart(next: unknown) {
  const normalized = normalizeCartItems(next);
  const changed = JSON.stringify(normalized) !== JSON.stringify(cachedCart);
  cachedCart = normalized;
  cartHydrated = true;
  if (!changed) return;
  for (const listener of cartListeners) listener(cachedCart);
}

function currentCart(): CartItem[] {
  if (!cartHydrated) publishCart(readCart());
  return cachedCart;
}

function writeLocalCart(next: CartItem[]) {
  const normalized = normalizeCartItems(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* storage can be full or blocked */
    }
    window.dispatchEvent(new Event('haven-cart'));
  }
  publishCart(normalized);
}

function readCartOwner(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(CART_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function writeCartOwner(phone: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CART_ACCOUNT_KEY, phone);
  } catch {
    /* storage can be full or blocked */
  }
}

interface AccountCartResponse {
  items?: unknown;
  preview?: boolean;
  error?: string;
}

async function requestAccountCart(method: 'GET' | 'POST' | 'PUT', items?: CartItem[]): Promise<AccountCartResponse> {
  let response: Response;
  try {
    response = await fetch('/api/account/cart', {
      method,
      cache: 'no-store',
      ...(method === 'GET'
        ? {}
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items }),
          }),
    });
  } catch {
    throw new Error('Cart request could not reach the server.');
  }
  const body = (await response.json().catch(() => null)) as AccountCartResponse | null;
  if (!response.ok) throw new Error(body?.error ?? 'Cart request failed.');
  return body ?? {};
}

async function syncAccountCart(phone: string | null): Promise<void> {
  if (syncedCartPhone === phone) return;
  if (cartSyncInFlight) {
    await cartSyncInFlight;
    if (syncedCartPhone === phone) return;
  }

  const task = (async () => {
    if (phone === null) {
      activeCartPhone = null;
      accountCartSyncEnabled = false;
      syncedCartPhone = null;
      return;
    }

    activeCartPhone = phone;
    accountCartSyncEnabled = false;
    syncingCartPhone = phone;
    pendingCartMutations = [];
    const guestCart = currentCart();

    try {
      const response = await requestAccountCart('GET');
      if (response.preview || !Array.isArray(response.items)) {
        syncedCartPhone = phone;
        return;
      }

      let accountItems = normalizeCartItems(response.items);
      if (readCartOwner() === null && guestCart.length > 0) {
        const merged = await requestAccountCart('POST', guestCart);
        if (merged.preview || !Array.isArray(merged.items)) {
          syncedCartPhone = phone;
          return;
        }
        accountItems = normalizeCartItems(merged.items);
      }

      writeCartOwner(phone);
      writeLocalCart(accountItems);

      while (pendingCartMutations.length > 0) {
        const mutations = pendingCartMutations.splice(0);
        accountItems = mutations.reduce((items, mutate) => normalizeCartItems(mutate(items)), accountItems);
        writeLocalCart(accountItems);
        const saved = await requestAccountCart('PUT', accountItems);
        if (saved.preview || !Array.isArray(saved.items)) {
          syncedCartPhone = phone;
          return;
        }
        accountItems = normalizeCartItems(saved.items);
        if (pendingCartMutations.length === 0) writeLocalCart(accountItems);
      }

      accountCartSyncEnabled = true;
      syncedCartPhone = phone;
    } catch {
      accountCartSyncEnabled = false;
      syncedCartPhone = phone;
    } finally {
      if (syncingCartPhone === phone) syncingCartPhone = null;
      pendingCartMutations = [];
    }
  })();

  cartSyncInFlight = task;
  try {
    await task;
  } finally {
    if (cartSyncInFlight === task) cartSyncInFlight = null;
  }
}

function queueAccountCartWrite(phone: string, items: CartItem[]) {
  const snapshot = normalizeCartItems(items);
  accountCartWrites = accountCartWrites
    .catch(() => undefined)
    .then(async () => {
      if (activeCartPhone !== phone || !accountCartSyncEnabled) return;
      try {
        const response = await requestAccountCart('PUT', snapshot);
        if (response.preview && activeCartPhone === phone) accountCartSyncEnabled = false;
      } catch {
        /* The browser copy remains available if the account API is offline. */
      }
    });
}

export function useCart() {
  const { user, loading: sessionLoading } = useSession();
  const [items, setItems] = useState<CartItem[]>(() => (cartHydrated ? cachedCart : []));

  useEffect(() => {
    const listener: CartListener = (next) => setItems(next);
    cartListeners.add(listener);
    if (!cartHydrated) publishCart(readCart());
    else setItems(cachedCart);

    const onStorage = (event: StorageEvent) => {
      if (event.key === CART_STORAGE_KEY) publishCart(readCart());
    };
    const onCartChange = () => publishCart(readCart());
    window.addEventListener('storage', onStorage);
    window.addEventListener('haven-cart', onCartChange);
    return () => {
      cartListeners.delete(listener);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('haven-cart', onCartChange);
    };
  }, []);

  const phone = user?.phone ?? null;
  useEffect(() => {
    if (sessionLoading) return;
    void syncAccountCart(phone);
  }, [phone, sessionLoading]);

  const mutate = useCallback((mutation: CartMutation) => {
    const next = normalizeCartItems(mutation(currentCart()));
    writeLocalCart(next);
    if (activeCartPhone && syncingCartPhone === activeCartPhone && cartSyncInFlight) {
      pendingCartMutations.push(mutation);
    } else if (activeCartPhone && accountCartSyncEnabled) {
      queueAccountCartWrite(activeCartPhone, next);
    }
  }, []);

  const addItem = useCallback((item: CartItem) => {
    mutate((current) => mergeCartItems(current, [item]));
  }, [mutate]);

  const setQuantity = useCallback((variantId: string, quantity: number) => {
    mutate((current) => {
      const item = current.find((entry) => entry.variantId === variantId);
      if (quantity <= 0) return current.filter((entry) => entry.variantId !== variantId);
      const limit = cartLineLimit(item?.stock);
      return current.map((entry) => (
        entry.variantId === variantId
          ? { ...entry, quantity: Math.max(1, Math.min(limit, Math.trunc(quantity))) }
          : entry
      ));
    });
  }, [mutate]);

  const removeItem = useCallback((variantId: string) => {
    mutate((current) => current.filter((entry) => entry.variantId !== variantId));
  }, [mutate]);

  const clearCart = useCallback(() => mutate(() => []), [mutate]);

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
      stock: variant.stock,
    });
    await new Promise(resolve => setTimeout(resolve, 300));
    notifyCartAdded(product.name);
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