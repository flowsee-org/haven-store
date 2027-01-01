'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowLeftRight,
  Heart,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
} from '@/components/ui/hugeicons';
import { StatusSpinner } from '@/components/ui/status-spinner';
import { Magnetic } from '@/components/vibe/primitives';
import { VibeStockNotify } from '@/components/vibe/stock-alert';
import { VibeRatingBadge } from '@/components/vibe/product-reviews';
import { NumberField } from '@/components/ui/number-field';
import { notifyCartAdded, useCart } from '@/components/ui/retail-client';
import { MAX_COMPARE, useCompare } from '@/lib/client/compare';
import { useSaved } from '@/lib/client/favorites';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import type { HavenProduct } from '@/lib/mock-products';

type ProductVariant = NonNullable<HavenProduct['variants']>[number];

/**
 * VibeKit wishlist pill: the heart bursts and pops on save, and the saved
 * state stays in sync with the shared favourites store.
 */
export function VibeFavoriteButton({ slug, className = '' }: { slug: string; className?: string }) {
  const { saved, toggle } = useSaved();
  const active = saved.includes(slug);
  const [burst, setBurst] = useState(0);

  const handleClick = () => {
    if (!active) setBurst((value) => value + 1);
    void toggle(slug);
  };

  return (
    <button
      type="button"
      className={`vk-wish${active ? ' is-saved' : ''}${className ? ` ${className}` : ''}`}
      aria-label={active ? 'حذف از علاقه‌مندی‌ها' : 'ذخیره در علاقه‌مندی‌ها'}
      aria-pressed={active}
      onClick={handleClick}
    >
      <span className="vk-wish-icon" key={burst} aria-hidden="true">
        <Heart size={18} fill={active ? 'currentColor' : 'none'} />
      </span>
      <span className="vk-wish-label">{active ? 'ذخیره شد' : 'ذخیره در علاقه‌مندی‌ها'}</span>
      {active && burst > 0 ? <span key={`ring-${burst}`} className="vk-wish-ring" aria-hidden="true" /> : null}
    </button>
  );
}

/**
 * VibeKit compare pill: adds the product to the browser's comparison list and
 * reflects whether it is already selected.
 */
export function VibeCompareButton({ slug, className = '' }: { slug: string; className?: string }) {
  const { slugs, toggle, isFull } = useCompare();
  const active = slugs.includes(slug);
  const blocked = !active && isFull;

  return (
    <button
      type="button"
      className={`vk-compare-pill${active ? ' is-active' : ''}${blocked ? ' is-blocked' : ''}${className ? ` ${className}` : ''}`}
      aria-label={active ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
      aria-pressed={active}
      aria-disabled={blocked || undefined}
      title={
        active
          ? 'حذف از مقایسه'
          : blocked
            ? `حداکثر ${toPersianDigits(MAX_COMPARE)} محصول را می‌توان مقایسه کرد`
            : 'افزودن به مقایسه'
      }
      onClick={() => {
        if (active || !isFull) toggle(slug);
      }}
    >
      <ArrowLeftRight size={17} aria-hidden="true" />
      <span>{active ? 'در مقایسه' : 'افزودن به مقایسه'}</span>
    </button>
  );
}

/**
 * Add-to-cart CTA with the same 300ms handoff as the rest of the storefront:
 * the cart updates immediately, then the confirmation toast fires.
 */
function VibeAddToCartButton({
  product,
  variant,
  quantity,
  className = '',
}: {
  product: HavenProduct;
  variant: ProductVariant | undefined;
  quantity: number;
  className?: string;
}) {
  const { addItem } = useCart();
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState(false);
  const busyTimer = useRef<number | null>(null);
  const addedTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (busyTimer.current !== null) window.clearTimeout(busyTimer.current);
      if (addedTimer.current !== null) window.clearTimeout(addedTimer.current);
    },
    [],
  );

  const purchasable = variant && variant.stock > 0 ? variant : undefined;
  const hasPrice = (product.price ?? 0) > 0;
  const label = busy
    ? 'در حال افزودن…'
    : added
      ? 'به سبد اضافه شد'
      : purchasable
        ? 'افزودن به سبد خرید'
        : hasPrice
          ? 'فعلاً ناموجود'
          : 'به‌زودی قابل سفارش';

  const handleAdd = () => {
    if (!purchasable || busy) return;
    if (addedTimer.current !== null) window.clearTimeout(addedTimer.current);
    setAdded(false);
    setBusy(true);
    addItem({
      variantId: purchasable.id,
      quantity: Math.max(1, Math.min(20, quantity)),
      unitPrice: (product.price ?? 0) + (purchasable.priceDiff ?? 0),
      name: product.name,
      image: product.image,
      slug: product.slug,
      colorHex: purchasable.colorHex,
      colorName: purchasable.colorName,
      size: purchasable.size,
      stock: purchasable.stock,
    });
    busyTimer.current = window.setTimeout(() => {
      notifyCartAdded(product.name);
      setBusy(false);
      setAdded(true);
      addedTimer.current = window.setTimeout(() => setAdded(false), 1800);
    }, 300);
  };

  return (
    <button
      type="button"
      className={`vk-buy-add${added ? ' is-added' : ''}${className ? ` ${className}` : ''}`}
      disabled={!purchasable || busy}
      aria-busy={busy}
      onClick={handleAdd}
    >
      {busy || added ? (
        <StatusSpinner size={18} state={added ? 'success' : 'loading'} />
      ) : (
        <ShoppingBag size={18} aria-hidden="true" />
      )}
      <span aria-live="polite">{label}</span>
    </button>
  );
}

/**
 * VibeKit product detail: the information column (title, rating, option chips
 * and main specs) and the sticky seller box (trust notes, live price, stock,
 * quantity counter and add-to-cart), matching the VibeKit product-detail
 * block. Every stock state from the legacy panel is preserved (in stock, low
 * stock, sold out, price coming soon, notify-me for sold-out sizes).
 */
export function VibeProductDetail({
  product,
  badgeLabel,
}: {
  product: HavenProduct;
  badgeLabel: string;
}) {
  const variants = product.variants ?? [];
  const colors = Array.from(new Set(variants.map((variant) => variant.colorHex).filter(Boolean)));
  const colorNames = Array.from(new Set(variants.map((variant) => variant.colorName).filter(Boolean)));
  const allSizes = Array.from(new Set(variants.map((variant) => variant.size).filter(Boolean)));
  const [colorHex, setColorHex] = useState<string | null>(colors[0] ?? null);
  const colorVariants = variants.filter((variant) => !colorHex || variant.colorHex === colorHex);
  const sizesForColor = Array.from(new Set(colorVariants.map((variant) => variant.size).filter(Boolean)));
  const [size, setSize] = useState<string | null>(
    (colorVariants.find((variant) => variant.stock > 0) ?? colorVariants[0])?.size ?? null,
  );
  const [quantity, setQuantity] = useState(1);

  // Keep the selection honest: never fall back to another size or colour behind the shopper's back.
  const variant = variants.find(
    (item) => (!colorHex || item.colorHex === colorHex) && (!size || item.size === size),
  );
  const basePrice = product.price ?? 0;
  const price = basePrice + (variant?.priceDiff ?? 0);
  const availableStock = variant?.stock ?? 0;
  const showPrice = basePrice > 0;
  const priceLine = showPrice ? formatToman(price) : 'قیمت به‌زودی';
  const selectedColorName = variants.find((item) => item.colorHex === colorHex)?.colorName;
  const oldPrice = product.oldPrice && showPrice && product.oldPrice > price ? product.oldPrice : null;
  const off = oldPrice ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
  const lowStock = availableStock > 0 && availableStock <= 5;
  const maxQuantity = Math.max(1, Math.min(20, availableStock || 1));
  const selectedQuantity = Math.min(quantity, maxQuantity);
  const notifyVariant = variant && availableStock <= 0 ? variant : undefined;
  const stockNote = variant && showPrice
    ? availableStock > 0
      ? `موجود · ${toPersianDigits(availableStock)} عدد`
      : 'ناموجود'
    : null;

  const specs: Array<{ label: string; value: string; wide?: boolean }> = [
    { label: 'دسته‌بندی', value: product.category || '—' },
    { label: 'طرح', value: badgeLabel || '—' },
    { label: 'رنگ‌ها', value: colorNames.length > 0 ? colorNames.join('، ') : '—' },
    { label: 'سایزها', value: allSizes.length > 0 ? allSizes.join('، ') : '—' },
  ];
  if (product.tag) specs.push({ label: 'جنس و فرم', value: product.tag, wide: true });

  const selectColor = (nextColor: string) => {
    if (nextColor === colorHex) return;
    setColorHex(nextColor);
    const nextVariants = variants.filter((variantItem) => variantItem.colorHex === nextColor);
    const keepsSize = nextVariants.some(
      (variantItem) => variantItem.size === size && variantItem.stock > 0,
    );
    if (!keepsSize) {
      const firstAvailable = nextVariants.find((variantItem) => variantItem.stock > 0) ?? nextVariants[0];
      setSize(firstAvailable?.size ?? null);
    }
    setQuantity(1);
  };

  const selectSize = (nextSize: string) => {
    if (nextSize !== size) setQuantity(1);
    setSize(nextSize);
  };

  return (
    <>
      <section className="vk-pd-info" aria-label="مشخصات و خرید محصول">
        <span className="vk-pd-kicker">
          <i aria-hidden="true" />
          هاون · {badgeLabel}
        </span>
        <h1>{product.name}</h1>

        <div className="vk-pd-meta">
          <span className="vk-pd-category">{product.category} زنانه</span>
          <VibeRatingBadge key={product.slug} productSlug={product.slug} />
        </div>

        <p className="vk-pd-desc">{product.description}</p>

        <div className="vk-pd-actions">
          <VibeFavoriteButton slug={product.slug} className="vk-pd-fav" />
          <VibeCompareButton slug={product.slug} className="vk-pd-compare" />
        </div>

        {colors.length > 0 ? (
          <div className="vk-option-group" role="radiogroup" aria-labelledby={`vk-color-label-${product.slug}`}>
            <div className="vk-option-head">
              <span className="vk-option-label" id={`vk-color-label-${product.slug}`}>رنگ</span>
              {selectedColorName ? <span className="vk-option-value">{selectedColorName}</span> : null}
            </div>
            <div className="vk-color-row">
              {colors.map((color) => {
                const colorName = variants.find((variantItem) => variantItem.colorHex === color)?.colorName;
                const selected = colorHex === color;
                return (
                  <label
                    key={color}
                    className={`vk-color-btn${selected ? ' is-selected' : ''}`}
                    style={{ '--vk-swatch': color } as CSSProperties}
                    title={colorName ?? 'انتخاب رنگ'}
                  >
                    <input
                      type="radio"
                      name={`vk-color-${product.slug}`}
                      value={color}
                      checked={selected}
                      onChange={() => selectColor(color)}
                      className="sr-only"
                      aria-label={colorName ? `انتخاب رنگ ${colorName}` : 'انتخاب رنگ'}
                    />
                    <i aria-hidden="true" />
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        {sizesForColor.length > 0 ? (
          <div className="vk-option-group" role="radiogroup" aria-labelledby={`vk-size-label-${product.slug}`}>
            <div className="vk-option-head">
              <span className="vk-option-label" id={`vk-size-label-${product.slug}`}>سایز</span>
              <span className="vk-option-value">{size ?? 'انتخاب کن'}</span>
            </div>
            <div className="vk-size-row">
              {sizesForColor.map((item) => {
                const optionVariant = variants.find(
                  (variantItem) =>
                    variantItem.size === item && (!colorHex || variantItem.colorHex === colorHex),
                );
                const outOfStock = (optionVariant?.stock ?? 0) <= 0;
                const selected = size === item;
                return (
                  <label
                    key={item}
                    className={`vk-size-btn${selected ? ' is-selected' : ''}${outOfStock ? ' is-out' : ''}`}
                    title={outOfStock ? `سایز ${item} ناموجود است؛ برای خبردار شدن انتخابش کن` : `انتخاب سایز ${item}`}
                  >
                    <input
                      type="radio"
                      name={`vk-size-${product.slug}`}
                      value={item}
                      checked={selected}
                      onChange={() => selectSize(item)}
                      className="sr-only"
                      aria-label={outOfStock ? `سایز ${item}، ناموجود؛ برای خبردار شدن انتخاب کن` : `انتخاب سایز ${item}`}
                    />
                    <span>{item}</span>
                    {outOfStock ? <small>ناموجود</small> : null}
                  </label>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="vk-pd-specs">
          <h2>ویژگی‌های اصلی</h2>
          <dl className="vk-pd-spec-grid">
            {specs.map((spec) => (
              <div key={spec.label} className={spec.wide ? 'vk-pd-spec-wide' : undefined}>
                <dt>{spec.label}</dt>
                <dd>{spec.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <aside className="vk-pd-buybox" aria-label="خرید و ارسال">
        <ul className="vk-buybox-trust" aria-label="خدمات هاون">
          <li>
            <Store size={17} aria-hidden="true" />
            <span>فروشنده: <strong>هاون</strong></span>
          </li>
          <li>
            <ShieldCheck size={17} aria-hidden="true" />
            <span><strong>خرید امن</strong> · پرداخت مطمئن</span>
          </li>
          <li>
            <Truck size={17} aria-hidden="true" />
            <span><strong>ارسال سریع</strong> · ۲۴ ساعت کاری</span>
          </li>
          <li>
            <RotateCcw size={17} aria-hidden="true" />
            <span><strong>تعویض آسان</strong> · تا ۷ روز</span>
          </li>
        </ul>

        <div className="vk-buy-price">
          <div>
            <span className="vk-buy-price-label">قیمت</span>
            <strong key={priceLine}>{priceLine}</strong>
            {oldPrice ? (
              <span className="vk-buy-old">
                <del>{formatToman(oldPrice)}</del>
                {off > 0 ? <b>{toPersianDigits(off)}٪ تخفیف</b> : null}
              </span>
            ) : null}
          </div>
          {variant && showPrice ? (
            <span
              key={`${variant.id}-${availableStock}`}
              className={`vk-stock-pill ${availableStock > 0 ? 'has-stock' : 'no-stock'}${lowStock ? ' is-low' : ''}`}
              role="status"
            >
              {availableStock > 0
                ? lowStock
                  ? `تنها ${toPersianDigits(availableStock)} عدد مانده`
                  : `موجود · ${toPersianDigits(availableStock)} عدد`
                : 'این ترکیب ناموجود است'}
            </span>
          ) : null}
        </div>

        <div className="vk-buy-actions">
          {showPrice && availableStock > 0 ? (
            <div className="vk-buy-qty">
              <NumberField
                value={selectedQuantity}
                onChange={setQuantity}
                min={1}
                max={maxQuantity}
                aria-label="تعداد محصول"
                className="purchase-qty"
              />
            </div>
          ) : null}
          {notifyVariant ? (
            <VibeStockNotify product={product} variant={notifyVariant} className="vk-buy-notify" />
          ) : (
            <Magnetic strength={0.16}>
              <VibeAddToCartButton product={product} variant={variant} quantity={selectedQuantity} />
            </Magnetic>
          )}
        </div>
      </aside>

      <div className="vk-mobile-buy">
        <div className="vk-mobile-buy-copy">
          <span>قیمت</span>
          <strong>{priceLine}</strong>
          {stockNote ? <small>{stockNote}</small> : null}
        </div>
        {notifyVariant ? (
          <VibeStockNotify product={product} variant={notifyVariant} />
        ) : (
          <VibeAddToCartButton product={product} variant={variant} quantity={selectedQuantity} />
        )}
      </div>
    </>
  );
}
