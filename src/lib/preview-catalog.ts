import { products as previewProducts } from '@/lib/mock-products';

/**
 * Resolves a cart variant against the bundled preview catalog.
 *
 * Used when the deployment has no database (FreeMilk preview): the storefront
 * renders the bundled catalog, so orders and discounts must be priced from the
 * same source, otherwise the cart could never be checked out.
 */
export interface PreviewCatalogLine {
  productSlug: string;
  title: string;
  colorName: string;
  size: string;
  unitPrice: number;
  stock: number;
}

export function resolvePreviewLine(variantId: string): PreviewCatalogLine | null {
  for (const product of previewProducts) {
    const variant = product.variants?.find((item) => item.id === variantId);
    if (!variant) continue;
    const basePrice = product.price ?? 0;
    if (basePrice <= 0) continue;
    const unitPrice = basePrice + (variant.priceDiff ?? 0);
    if (unitPrice <= 0) continue;
    return {
      productSlug: product.slug,
      title: product.name,
      colorName: variant.colorName ?? '',
      size: variant.size,
      unitPrice,
      stock: variant.stock,
    };
  }
  return null;
}
