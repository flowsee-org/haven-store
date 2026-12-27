'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Grid,
  List,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from '@/components/ui/hugeicons';
import { VibeProductCard } from '@/components/vibe/product-card';
import { useSaved } from '@/lib/client/favorites';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import { products as fallbackProducts, type HavenProduct } from '@/lib/mock-products';

export type CatalogCategory = {
  slug: string;
  title: string;
  description?: string | null;
  image?: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount?: number;
};

type SortValue = 'default' | 'name' | 'price-asc' | 'price-desc' | 'newest';
type PriceBounds = { min: number; max: number; hasRange: boolean };
type PriceRangeValue = [number, number];

const FALLBACK_CATEGORIES: CatalogCategory[] = [
  { slug: 'pants', title: 'شلوار', isActive: true, sortOrder: 1 },
  { slug: 'tees', title: 'تیشرت', isActive: true, sortOrder: 2 },
  { slug: 'tops', title: 'بلوز', isActive: true, sortOrder: 3 },
  { slug: 'sets', title: 'ست', isActive: true, sortOrder: 4 },
];

const PATTERNS = ['چهارخانه', 'راه‌راه', 'ساده'] as const;
const PRICE_STEP = 50_000;
const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'Free'];

const SORT_OPTIONS: Array<{ value: SortValue; label: string }> = [
  { value: 'default', label: 'چیدمان فروشگاه' },
  { value: 'newest', label: 'جدیدترین' },
  { value: 'price-asc', label: 'ارزان‌ترین' },
  { value: 'price-desc', label: 'گران‌ترین' },
  { value: 'name', label: 'نام محصول' },
];

function normalizeText(value: string): string {
  return value
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\u200c/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function resolveSort(value: string | undefined): SortValue {
  return SORT_OPTIONS.some((option) => option.value === value) ? (value as SortValue) : 'default';
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function computePriceBounds(source: HavenProduct[]): PriceBounds {
  const prices = source
    .map((product) => product.price)
    .filter((price): price is number => typeof price === 'number' && Number.isFinite(price) && price > 0);
  if (prices.length === 0) return { min: 0, max: 0, hasRange: false };
  const rawMin = Math.min(...prices);
  const rawMax = Math.max(...prices);
  const min = Math.max(0, Math.floor(rawMin / PRICE_STEP) * PRICE_STEP);
  const max = Math.ceil(rawMax / PRICE_STEP) * PRICE_STEP;
  return { min, max, hasRange: max > min };
}

function parsePrice(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

function resolvePriceRange(
  rawMin: string | undefined,
  rawMax: string | undefined,
  bounds: PriceBounds,
): PriceRangeValue {
  if (!bounds.hasRange) return [bounds.min, bounds.max];
  let low = bounds.min;
  let high = bounds.max;
  const parsedLow = parsePrice(rawMin);
  const parsedHigh = parsePrice(rawMax);
  if (parsedLow !== null) {
    low = clamp(Math.round(parsedLow / PRICE_STEP) * PRICE_STEP, bounds.min, bounds.max - PRICE_STEP);
  }
  if (parsedHigh !== null) {
    high = clamp(Math.round(parsedHigh / PRICE_STEP) * PRICE_STEP, bounds.min + PRICE_STEP, bounds.max);
  }
  if (low >= high) return [bounds.min, bounds.max];
  return [low, high];
}

function matchesCategory(
  product: HavenProduct,
  rawCategory: string,
  activeCategory: CatalogCategory | undefined,
): boolean {
  if (!rawCategory) return true;
  return (
    product.categorySlug === rawCategory ||
    product.category === rawCategory ||
    (activeCategory
      ? product.categorySlug === activeCategory.slug || product.category === activeCategory.title
      : false)
  );
}

function computeSizeOptions(source: HavenProduct[]): string[] {
  const seen = new Map<string, string>();
  for (const product of source) {
    for (const variant of product.variants ?? []) {
      if (variant.stock <= 0) continue;
      const label = variant.size.trim();
      if (!label) continue;
      const key = label.toLowerCase();
      if (!seen.has(key)) seen.set(key, label);
    }
  }
  return Array.from(seen.values()).sort((a, b) => {
    const aIndex = SIZE_ORDER.findIndex((item) => item.toLowerCase() === a.toLowerCase());
    const bIndex = SIZE_ORDER.findIndex((item) => item.toLowerCase() === b.toLowerCase());
    if (aIndex === -1 && bIndex === -1) return a.localeCompare(b, 'fa');
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });
}

function productHasSize(product: HavenProduct, size: string): boolean {
  const target = size.trim().toLowerCase();
  if (!target) return true;
  return (product.variants ?? []).some(
    (variant) => variant.stock > 0 && variant.size.trim().toLowerCase() === target,
  );
}

/**
 * VibeKit price slider: two overlaid native ranges keep keyboard and touch
 * behaviour for free, with a spring thumb and a filled track between them.
 */
function PriceRange({
  bounds,
  value,
  onChange,
}: {
  bounds: PriceBounds;
  value: PriceRangeValue;
  onChange: (next: PriceRangeValue) => void;
}) {
  if (!bounds.hasRange) return null;
  const span = bounds.max - bounds.min;
  const lowPct = clamp(((value[0] - bounds.min) / span) * 100, 0, 100);
  const highPct = clamp(((value[1] - bounds.min) / span) * 100, 0, 100);
  const mid = (bounds.min + bounds.max) / 2;
  const lowZ = value[0] > mid ? 5 : 3;
  const highZ = value[1] < mid ? 5 : 4;

  const handleLow = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Math.min(Number(event.target.value), value[1] - PRICE_STEP);
    onChange([clamp(next, bounds.min, bounds.max - PRICE_STEP), value[1]]);
  };
  const handleHigh = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Math.max(Number(event.target.value), value[0] + PRICE_STEP);
    onChange([value[0], clamp(next, bounds.min + PRICE_STEP, bounds.max)]);
  };

  return (
    <div className="vk-price-control">
      <div className="vk-price-top">
        <span className="vk-price-title">محدوده قیمت</span>
        <span className="vk-price-hint">دسته‌ها را بکش</span>
      </div>
      <div className="vk-price-values" aria-hidden="true">
        <span>
          <small>از</small>
          <strong>{formatToman(value[0])}</strong>
        </span>
        <span>
          <small>تا</small>
          <strong>{formatToman(value[1])}</strong>
        </span>
      </div>
      <div
        className="vk-price-range"
        dir="ltr"
        style={{ '--vk-low': `${lowPct}%`, '--vk-high': `${highPct}%` } as CSSProperties}
      >
        <div className="vk-price-track" aria-hidden="true">
          <span />
        </div>
        <input
          type="range"
          min={bounds.min}
          max={bounds.max}
          step={PRICE_STEP}
          value={value[0]}
          onChange={handleLow}
          aria-label="حداقل قیمت"
          aria-valuetext={formatToman(value[0])}
          style={{ zIndex: lowZ }}
        />
        <input
          type="range"
          min={bounds.min}
          max={bounds.max}
          step={PRICE_STEP}
          value={value[1]}
          onChange={handleHigh}
          aria-label="حداکثر قیمت"
          aria-valuetext={formatToman(value[1])}
          style={{ zIndex: highZ }}
        />
      </div>
    </div>
  );
}

/** Bottom sheet with a drag-to-dismiss handle for the catalog filters on phones. */
function CatalogFilterSheet({
  sheetId,
  titleId,
  bounds,
  value,
  onChange,
  sizeOptions,
  selectedSize,
  onSizeChange,
  onClose,
  onReset,
  canReset,
  resultCount,
}: {
  sheetId: string;
  titleId: string;
  bounds: PriceBounds;
  value: PriceRangeValue;
  onChange: (next: PriceRangeValue) => void;
  sizeOptions: string[];
  selectedSize: string;
  onSizeChange: (next: string) => void;
  onClose: () => void;
  onReset: () => void;
  canReset: boolean;
  resultCount: number;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; distance: number } | null>(null);

  const setDrag = (distance: number) => {
    panelRef.current?.style.setProperty('--vk-drag', `${distance}px`);
  };

  const finishDrag = (cancelled: boolean) => {
    const state = dragRef.current;
    if (!state) return;
    dragRef.current = null;
    panelRef.current?.classList.remove('is-dragging');
    setDrag(0);
    if (!cancelled && state.distance > 92) onClose();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragRef.current = { startY: event.clientY, distance: 0 };
    panelRef.current?.classList.add('is-dragging');
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state) return;
    state.distance = Math.max(0, event.clientY - state.startY);
    setDrag(state.distance);
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    finishDrag(false);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture may already be gone */
    }
  };

  return (
    <div className="vk-cat-sheet-layer">
      <button
        type="button"
        className="vk-cat-sheet-backdrop"
        aria-label="بستن فیلترها"
        onClick={onClose}
      />
      <div className="vk-cat-sheet-shell">
        <div
          id={sheetId}
          ref={panelRef}
          className="vk-cat-sheet"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div
            className="vk-cat-sheet-grab"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => finishDrag(true)}
          >
            <span className="vk-cat-sheet-handle" aria-hidden="true" />
          </div>

          <div className="vk-cat-sheet-head">
            <h2 id={titleId}>فیلترهای کاتالوگ</h2>
            <button type="button" className="vk-cat-round-btn" aria-label="بستن" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="vk-cat-sheet-body">
            {bounds.hasRange ? <PriceRange bounds={bounds} value={value} onChange={onChange} /> : null}

            {sizeOptions.length > 0 ? (
              <div className="vk-sheet-size-group">
                <div className="vk-price-top">
                  <span className="vk-price-title">سایز</span>
                  <span className="vk-price-hint">یک سایز انتخاب کن</span>
                </div>
                <div className="vk-sheet-size-chips" role="group" aria-label="انتخاب سایز">
                  <button
                    type="button"
                    className={`vk-chip${!selectedSize ? ' is-active' : ''}`}
                    aria-pressed={!selectedSize}
                    onClick={() => onSizeChange('')}
                  >
                    همه سایزها
                  </button>
                  {sizeOptions.map((option) => {
                    const selected = selectedSize.toLowerCase() === option.toLowerCase();
                    return (
                      <button
                        key={option}
                        type="button"
                        className={`vk-chip vk-size-chip${selected ? ' is-active' : ''}`}
                        aria-pressed={selected}
                        onClick={() => onSizeChange(selected ? '' : option)}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <div className="vk-cat-sheet-foot">
            <button
              type="button"
              className="vk-pill vk-pill--glass"
              onClick={onReset}
              disabled={!canReset}
            >
              پاک کردن فیلترها
            </button>
            <button type="button" className="vk-pill vk-pill--solid vk-cat-sheet-apply" onClick={onClose}>
              دیدن {toPersianDigits(resultCount)} محصول
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function VibeCatalog({
  initialQuery = '',
  initialCategory = '',
  initialPattern = '',
  initialSize = '',
  initialSort = 'default',
  initialMinPrice = '',
  initialMaxPrice = '',
  onlySaved = false,
  catalogProducts,
  categories,
}: {
  initialQuery?: string;
  initialCategory?: string;
  initialPattern?: string;
  initialSize?: string;
  initialSort?: string;
  initialMinPrice?: string;
  initialMaxPrice?: string;
  onlySaved?: boolean;
  catalogProducts?: HavenProduct[];
  categories?: CatalogCategory[];
}) {
  const pathname = usePathname() || '/products';
  const { saved } = useSaved();
  const searchId = useId();
  const sheetId = useId();
  const sheetTitleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);

  const [term, setTerm] = useState(initialQuery);
  const [cat, setCat] = useState(initialCategory);
  const [pat, setPat] = useState(initialPattern);
  const [selectedSize, setSelectedSize] = useState(initialSize.trim());
  const [sort, setSort] = useState<SortValue>(() => resolveSort(initialSort));
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const source = useMemo(
    () => (catalogProducts && catalogProducts.length > 0 ? catalogProducts : fallbackProducts),
    [catalogProducts],
  );
  const bounds = useMemo(() => computePriceBounds(source), [source]);
  const sizeOptions = useMemo(() => computeSizeOptions(source), [source]);
  const categoryOptions = useMemo(() => {
    const active = (categories ?? []).filter((category) => category.isActive);
    return active.length > 0 ? active : FALLBACK_CATEGORIES;
  }, [categories]);
  const [priceRange, setPriceRange] = useState<PriceRangeValue>(() =>
    resolvePriceRange(initialMinPrice, initialMaxPrice, bounds),
  );

  // Server navigations (header links, shared URLs) replace the local filters.
  useEffect(() => {
    setTerm(initialQuery);
    setCat(initialCategory);
    setPat(initialPattern);
    setSelectedSize(initialSize.trim());
    setSort(resolveSort(initialSort));
    setPriceRange(resolvePriceRange(initialMinPrice, initialMaxPrice, bounds));
  }, [
    initialQuery,
    initialCategory,
    initialPattern,
    initialSize,
    initialSort,
    initialMinPrice,
    initialMaxPrice,
    bounds,
  ]);

  const activeCategory = useMemo(
    () => categoryOptions.find((category) => category.slug === cat || category.title === cat),
    [categoryOptions, cat],
  );

  const priceActive =
    bounds.hasRange && (priceRange[0] > bounds.min || priceRange[1] < bounds.max);
  const sizeActive = Boolean(selectedSize);
  const mobileFilterCount = (priceActive ? 1 : 0) + (sizeActive ? 1 : 0);
  const normalizedTerm = normalizeText(term);

  const baseFiltered = useMemo(
    () =>
      source.filter((product) => {
        if (onlySaved && !saved.includes(product.slug)) return false;
        if (pat && product.badge !== pat) return false;
        if (selectedSize && !productHasSize(product, selectedSize)) return false;
        if (
          normalizedTerm &&
          !normalizeText(`${product.name} ${product.category} ${product.badge}`).includes(normalizedTerm)
        ) {
          return false;
        }
        if (
          priceActive &&
          (typeof product.price !== 'number' ||
            product.price < priceRange[0] ||
            product.price > priceRange[1])
        ) {
          return false;
        }
        return true;
      }),
    [source, onlySaved, saved, pat, normalizedTerm, priceActive, priceRange, selectedSize],
  );

  const visible = useMemo(() => {
    let result = baseFiltered.filter((product) => matchesCategory(product, cat, activeCategory));
    if (sort === 'name') result = [...result].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    if (sort === 'price-asc') result = [...result].sort((a, b) => (a.price ?? 0) - (b.price ?? 0));
    if (sort === 'price-desc') result = [...result].sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    if (sort === 'newest') {
      result = [...result].sort((a, b) =>
        (b.createdAt ?? '').localeCompare(a.createdAt ?? ''),
      );
    }
    return result;
  }, [baseFiltered, cat, activeCategory, sort]);

  const activeFilters = useMemo(() => {
    const list: Array<{ key: string; label: string; clear: () => void }> = [];
    if (cat) {
      list.push({
        key: 'category',
        label: activeCategory?.title ?? cat,
        clear: () => setCat(''),
      });
    }
    if (pat) {
      list.push({ key: 'pattern', label: `طرح ${pat}`, clear: () => setPat('') });
    }
    if (selectedSize) {
      list.push({
        key: 'size',
        label: `سایز ${selectedSize}`,
        clear: () => setSelectedSize(''),
      });
    }
    if (term.trim()) {
      list.push({
        key: 'term',
        label: `جستجو: «${term.trim()}»`,
        clear: () => setTerm(''),
      });
    }
    if (priceActive) {
      list.push({
        key: 'price',
        label: `قیمت ${formatToman(priceRange[0], false)} تا ${formatToman(priceRange[1])}`,
        clear: () => setPriceRange([bounds.min, bounds.max]),
      });
    }
    return list;
  }, [cat, activeCategory, pat, selectedSize, term, priceActive, priceRange, bounds]);

  const resetFilters = useCallback(() => {
    setTerm('');
    setCat('');
    setPat('');
    setSelectedSize('');
    setPriceRange([bounds.min, bounds.max]);
  }, [bounds]);

  // Every filter lives in the address bar so reloads and shared links keep it.
  useEffect(() => {
    const params = new URLSearchParams();
    const trimmed = term.trim();
    if (trimmed) params.set('q', trimmed);
    if (cat) params.set('category', cat);
    if (pat) params.set('pattern', pat);
    if (selectedSize) params.set('size', selectedSize);
    if (onlySaved) params.set('saved', '1');
    if (sort !== 'default') params.set('sort', sort);
    if (priceActive) {
      if (priceRange[0] > bounds.min) params.set('minPrice', String(priceRange[0]));
      if (priceRange[1] < bounds.max) params.set('maxPrice', String(priceRange[1]));
    }
    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (currentUrl !== nextUrl) window.history.replaceState(null, '', nextUrl);
  }, [term, cat, pat, selectedSize, onlySaved, sort, priceActive, priceRange, bounds, pathname]);

  // Lock the page and close on Escape while the mobile price sheet is open.
  useEffect(() => {
    if (!filtersOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFiltersOpen(false);
    };
    const desktopQuery = window.matchMedia('(min-width: 901px)');
    const onBreakpointChange = () => {
      if (desktopQuery.matches) setFiltersOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    desktopQuery.addEventListener('change', onBreakpointChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      desktopQuery.removeEventListener('change', onBreakpointChange);
    };
  }, [filtersOpen]);

  return (
    <div className="vk-catalog">
      <div className="vk-cat-quick">
        <div className="vk-chip-row">
          <span className="vk-chip-row-label">دسته</span>
          <div className="vk-chip-scroll" role="group" aria-label="انتخاب دسته‌بندی">
            <button
              type="button"
              className={`vk-chip${!cat ? ' is-active' : ''}`}
              aria-pressed={!cat}
              onClick={() => setCat('')}
            >
              همه
            </button>
            {categoryOptions.map((category) => {
              const selected = Boolean(cat) && (cat === category.slug || cat === category.title);
              return (
                <button
                  key={category.slug}
                  type="button"
                  className={`vk-chip${selected ? ' is-active' : ''}`}
                  aria-pressed={selected}
                  onClick={() => setCat(selected ? '' : category.slug)}
                >
                  {category.title}
                </button>
              );
            })}
          </div>
        </div>

        <div className="vk-chip-row">
          <span className="vk-chip-row-label">طرح</span>
          <div className="vk-chip-scroll" role="group" aria-label="انتخاب طرح">
            <button
              type="button"
              className={`vk-chip${!pat ? ' is-active' : ''}`}
              aria-pressed={!pat}
              onClick={() => setPat('')}
            >
              همه طرح‌ها
            </button>
            {PATTERNS.map((pattern) => {
              const selected = pat === pattern;
              return (
                <button
                  key={pattern}
                  type="button"
                  className={`vk-chip${selected ? ' is-active' : ''}`}
                  aria-pressed={selected}
                  onClick={() => setPat(selected ? '' : pattern)}
                >
                  {pattern}
                </button>
              );
            })}
          </div>
        </div>

        {sizeOptions.length > 0 ? (
          <div className="vk-chip-row">
            <span className="vk-chip-row-label">سایز</span>
            <div className="vk-chip-scroll" role="group" aria-label="انتخاب سایز">
              <button
                type="button"
                className={`vk-chip${!selectedSize ? ' is-active' : ''}`}
                aria-pressed={!selectedSize}
                onClick={() => setSelectedSize('')}
              >
                همه سایزها
              </button>
              {sizeOptions.map((option) => {
                const selected = selectedSize.toLowerCase() === option.toLowerCase();
                return (
                  <button
                    key={option}
                    type="button"
                    className={`vk-chip vk-size-chip${selected ? ' is-active' : ''}`}
                    aria-pressed={selected}
                    onClick={() => setSelectedSize(selected ? '' : option)}
                  >
                    {option}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      <div className="vk-cat-bar">
        <form
          className="vk-cat-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <Search size={17} className="vk-cat-search-icon" aria-hidden="true" />
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="نام محصول، رنگ یا طرح را بنویس…"
            aria-label="جستجوی محصول"
          />
          {term ? (
            <button
              type="button"
              className="vk-cat-search-clear"
              aria-label="پاک کردن جستجو"
              onClick={() => {
                setTerm('');
                searchRef.current?.focus();
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : null}
        </form>

        <div className="vk-cat-bar-actions">
          {bounds.hasRange || sizeOptions.length > 0 ? (
            <button
              type="button"
              className="vk-pill vk-pill--solid vk-cat-filter-toggle"
              aria-expanded={filtersOpen}
              aria-controls={filtersOpen ? sheetId : undefined}
              onClick={() => setFiltersOpen(true)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              فیلترها
              {mobileFilterCount > 0 ? (
                <b className="vk-cat-filter-count">{toPersianDigits(mobileFilterCount)}</b>
              ) : null}
            </button>
          ) : null}

          <label className="vk-cat-sort">
            <span className="vk-cat-sort-label">مرتب‌سازی</span>
            <span className="vk-select-wrap">
              <select
                value={sort}
                onChange={(event) => setSort(resolveSort(event.target.value))}
                aria-label="مرتب‌سازی محصولات"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </span>
          </label>

          <div className="vk-view-toggle" role="group" aria-label="حالت نمایش">
            <button
              type="button"
              className={viewMode === 'grid' ? 'is-active' : ''}
              aria-label="نمای شبکه"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
            >
              <Grid size={16} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={viewMode === 'list' ? 'is-active' : ''}
              aria-label="نمای لیست"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
            >
              <List size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {bounds.hasRange ? (
        <div className="vk-cat-panel" aria-label="فیلتر قیمت">
          <PriceRange bounds={bounds} value={priceRange} onChange={setPriceRange} />
          <div className="vk-cat-panel-actions">
            <button
              type="button"
              className="vk-pill vk-pill--glass vk-cat-reset"
              onClick={resetFilters}
              disabled={activeFilters.length === 0}
            >
              <RotateCcw size={14} aria-hidden="true" />
              پاک کردن فیلترها
            </button>
          </div>
        </div>
      ) : null}

      <div className="vk-cat-results-head">
        <div className="vk-cat-count">
          <strong role="status" aria-live="polite">
            {toPersianDigits(visible.length)} محصول
          </strong>
          {onlySaved ? <span className="vk-cat-saved-pill">علاقه‌مندی‌ها</span> : null}
        </div>

        {activeFilters.length > 0 ? (
          <div className="vk-active-filters" aria-label="فیلترهای فعال">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                className="vk-active-chip"
                aria-label={`حذف فیلتر ${filter.label}`}
                onClick={filter.clear}
              >
                <span>{filter.label}</span>
                <X size={12} aria-hidden="true" />
              </button>
            ))}
            {activeFilters.length > 0 ? (
              <button type="button" className="vk-active-clear" onClick={resetFilters}>
                پاک کردن همه
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {visible.length > 0 ? (
        <div className={`vk-cat-grid${viewMode === 'list' ? ' is-list' : ''}`}>
          {visible.map((product, index) => (
            <div
              key={product.slug}
              className="vk-cat-item"
              style={{ '--vk-delay': `${Math.min(index, 8) * 45}ms` } as CSSProperties}
            >
              <VibeProductCard product={product} />
            </div>
          ))}
        </div>
      ) : (
        <div className="vk-cat-empty">
          <span className="vk-cat-empty-icon">
            <Search size={25} aria-hidden="true" />
          </span>
          <h2>
            {onlySaved && !normalizedTerm && activeFilters.length === 0
              ? 'هنوز انتخابی اینجا نیست'
              : 'محصولی پیدا نشد'}
          </h2>
          <p>
            {onlySaved
              ? normalizedTerm || activeFilters.length > 0
                ? 'با این فیلترها موردی در علاقه‌مندی‌هایت نیست؛ فیلترها را عوض کن.'
                : 'روی قلب هر محصول بزن تا مدل‌های دلخواهت اینجا ذخیره شوند.'
              : normalizedTerm
                ? `برای «${term.trim()}» نتیجه‌ای پیدا نکردیم. عبارت دیگری بنویس یا فیلترها را عوض کن.`
                : 'عبارت دیگری جستجو کن یا فیلترها را تغییر بده.'}
          </p>
          <div className="vk-cat-empty-actions">
            {activeFilters.length > 0 ? (
              <button type="button" className="vk-pill vk-pill--solid" onClick={resetFilters}>
                پاک کردن فیلترها
              </button>
            ) : null}
            <Link href="/products" className="vk-pill vk-pill--glass">
              دیدن همه محصولات
              <ArrowLeft size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {filtersOpen && (bounds.hasRange || sizeOptions.length > 0) ? (
        <CatalogFilterSheet
          sheetId={sheetId}
          titleId={sheetTitleId}
          bounds={bounds}
          value={priceRange}
          onChange={setPriceRange}
          sizeOptions={sizeOptions}
          selectedSize={selectedSize}
          onSizeChange={setSelectedSize}
          onClose={() => setFiltersOpen(false)}
          onReset={resetFilters}
          canReset={activeFilters.length > 0}
          resultCount={visible.length}
        />
      ) : null}
    </div>
  );
}
