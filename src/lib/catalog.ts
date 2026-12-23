import { parseImagesJson } from '@/lib/validation/product';
import type { HavenProduct } from '@/lib/mock-products';

/**
 * Returns true when a database is configured for catalog reads.
 * Prevents Prisma initialization errors during builds/tests/dev without DATABASE_URL.
 */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Structural subset of the Prisma Product (with variants) used for catalog mapping.
 * Keeps the mapper decoupled from generated Prisma client types.
 */
export interface CatalogProductRecord {
  slug: string;
  title: string;
  description: string | null;
  category: string;
  categorySlug?: string | null;
  pattern: string | null;
  basePrice: number;
  images: string;
  createdAt?: string;
  variants?: Array<{
    id?: string;
    colorHex: string;
    colorName?: string;
    size: string;
    stock: number;
    priceDiff: number;
  }>;
}

/**
 * Maps a database product record (with its color/size variants) onto the
 * storefront-facing HavenProduct shape used by cards, galleries and filters.
 */
export function toHavenProduct(product: CatalogProductRecord): HavenProduct {
  const images = parseImagesJson(product.images);
  const colors = Array.from(
    new Set((product.variants ?? []).map((v) => v.colorHex).filter(Boolean))
  ).filter((hex) => /^#[0-9a-fA-F]{3,8}$/.test(hex));

  return {
    slug: product.slug,
    name: product.title,
    category: product.category || 'عمومی',
    categorySlug: product.categorySlug || product.category || null,
    price: product.basePrice || 0,
    image: images[0] ?? '',
    gallery: images,
    badge: product.pattern || 'ساده',
    color: colors.length ? colors : ['#c9c4bd'],
    description: product.description || '',
    createdAt: product.createdAt,
    variants: (product.variants ?? [])
      .filter((v) => v.colorHex)
      .map((v) => ({
        id: v.id ?? '',
        colorHex: v.colorHex,
        colorName: v.colorName ?? v.colorHex,
        size: v.size,
        stock: v.stock,
        priceDiff: v.priceDiff,
      })),
  };
}
