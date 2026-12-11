'use client';

import { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { AddToCartButton } from '@/components/ui/retail-client';
import { formatToman, toPersianDigits } from '@/lib/iranian/currency';
import type { HavenProduct } from '@/lib/mock-products';

interface ProductPurchaseProps {
  product: HavenProduct;
}

export function ProductPurchase({ product }: ProductPurchaseProps) {
  const variants = product.variants ?? [];
  const colors = Array.from(new Set(variants.map((variant) => variant.colorHex).filter(Boolean)));
  const [colorHex, setColorHex] = useState<string | null>(colors[0] ?? null);
  const colorVariants = variants.filter((variant) => !colorHex || variant.colorHex === colorHex);
  const sizesForColor = Array.from(new Set(colorVariants.map((variant) => variant.size).filter(Boolean)));
  const [size, setSize] = useState<string | null>(
    (colorVariants.find((variant) => variant.stock > 0) ?? colorVariants[0])?.size ?? null
  );
  const [quantity, setQuantity] = useState(1);

  // Keep the selection honest: never fall back to another size or colour behind the shopper's back.
  const variant = variants.find(
    (item) => (!colorHex || item.colorHex === colorHex) && (!size || item.size === size)
  );
  const price = (product.price ?? 0) + (variant?.priceDiff ?? 0);
  const availableStock = variant?.stock ?? 0;
  const showPrice = (product.price ?? 0) > 0;
  const priceLine = showPrice ? formatToman(price) : 'قیمت به‌زودی';
  const selectedColorName = variants.find((variant) => variant.colorHex === colorHex)?.colorName;
  const maxQuantity = Math.max(1, Math.min(20, availableStock || 1));

  const selectColor = (nextColor: string) => {
    setColorHex(nextColor);
    const nextVariants = variants.filter((variant) => variant.colorHex === nextColor);
    const nextSizes = nextVariants.map((variant) => variant.size).filter(Boolean);
    if (!nextSizes.includes(size ?? '')) {
      const firstAvailable = nextVariants.find((variant) => variant.stock > 0) ?? nextVariants[0];
      setSize(firstAvailable?.size ?? null);
    }
    setQuantity(1);
  };

  return (
    <>
      <div className="purchase-options">
        {colors.length > 0 && (
          <div className="option-group">
            <span className="option-label">رنگ{selectedColorName ? `: ${selectedColorName}` : ''}</span>
            <div className="color-options">
              {colors.map((color) => {
                const colorName = variants.find((variant) => variant.colorHex === color)?.colorName;
                return (
                  <button
                    key={color}
                    type="button"
                    className={`color-option ${colorHex === color ? 'is-selected' : ''}`}
                    aria-label={colorName ? `انتخاب رنگ ${colorName}` : 'انتخاب رنگ'}
                    aria-pressed={colorHex === color}
                    onClick={() => selectColor(color)}
                  >
                    <i style={{ background: color }} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {sizesForColor.length > 0 && (
          <div className="option-group">
            <span className="option-label">سایز{size ? `: ${size}` : ''}</span>
            <div className="size-options">
              {sizesForColor.map((item) => {
                const optionVariant = variants.find(
                  (variant) => variant.size === item && (!colorHex || variant.colorHex === colorHex)
                );
                const outOfStock = (optionVariant?.stock ?? 0) <= 0;
                return (
                  <button
                    key={item}
                    type="button"
                    className={`size-option ${size === item ? 'is-selected' : ''} ${outOfStock ? 'is-disabled' : ''}`}
                    aria-label={outOfStock ? `سایز ${item}، ناموجود` : `انتخاب سایز ${item}`}
                    aria-pressed={size === item}
                    disabled={outOfStock}
                    onClick={() => {
                      setSize(item);
                      setQuantity(1);
                    }}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="purchase-price">
          <div>
            <span className="price-label">قیمت</span>
            <strong className="price-value">{priceLine}</strong>
          </div>
          {variant && showPrice && (
            <span className={`stock-note ${availableStock > 0 ? 'has-stock' : 'no-stock'}`}>
              {availableStock > 0 ? `موجود · ${toPersianDigits(availableStock)} عدد` : 'ناموجود'}
            </span>
          )}
        </div>

        <div className="purchase-actions">
          {showPrice && availableStock > 0 && (
            <div className="qty-stepper" role="group" aria-label="تعداد">
              <button
                type="button"
                aria-label="کم کردن تعداد محصول"
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
              >
                <Minus size={15} />
              </button>
              <span aria-live="polite">{toPersianDigits(quantity)}</span>
              <button
                type="button"
                aria-label="افزایش تعداد محصول"
                onClick={() => setQuantity((current) => Math.min(maxQuantity, current + 1))}
              >
                <Plus size={15} />
              </button>
            </div>
          )}
          <AddToCartButton
            product={product}
            variantId={variant?.id}
            colorHex={variant?.colorHex}
            size={variant?.size}
            quantity={quantity}
          />
        </div>
      </div>

      <div className="mobile-buy-bar">
        <div className="mobile-buy-copy">
          <span>قیمت</span>
          <strong>{priceLine}</strong>
          {variant && availableStock > 0 && <small>موجود · {toPersianDigits(availableStock)} عدد</small>}
        </div>
        <AddToCartButton
          product={product}
          variantId={variant?.id}
          colorHex={variant?.colorHex}
          size={variant?.size}
          quantity={quantity}
          className="bar-cta"
        />
      </div>
    </>
  );
}
