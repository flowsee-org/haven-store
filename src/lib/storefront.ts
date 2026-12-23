import { prisma, withPrismaRetry } from '@/lib/prisma';
import { isDatabaseConfigured, toHavenProduct, type CatalogProductRecord } from '@/lib/catalog';
import { products as fallbackProducts, type HavenProduct } from '@/lib/mock-products';

export interface StoreCategory {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  productCount: number;
}

/**
 * Fallback taxonomy used when the database is not configured or holds no
 * category rows yet, so the storefront still renders a coherent catalog.
 */
export const storeCategories: StoreCategory[] = [
  {
    id: 'cat-pants',
    slug: 'pants',
    title: 'شلوار',
    description: 'آزاد و راحت',
    image: '/images/products/7533.webp',
    isActive: true,
    sortOrder: 1,
    productCount: fallbackProducts.filter((product) => product.categorySlug === 'pants').length,
  },
  {
    id: 'cat-tees',
    slug: 'tees',
    title: 'تیشرت',
    description: 'ساده و خنک',
    image: '/images/products/7552.webp',
    isActive: true,
    sortOrder: 2,
    productCount: fallbackProducts.filter((product) => product.categorySlug === 'tees').length,
  },
  {
    id: 'cat-tops',
    slug: 'tops',
    title: 'بلوز',
    description: 'سبک و آزاد',
    image: '/images/products/7561.webp',
    isActive: true,
    sortOrder: 3,
    productCount: fallbackProducts.filter((product) => product.categorySlug === 'tops').length,
  },
  {
    id: 'cat-sets',
    slug: 'sets',
    title: 'ست',
    description: 'هماهنگ و آماده',
    image: '/images/products/7565.webp',
    isActive: true,
    sortOrder: 4,
    productCount: fallbackProducts.filter((product) => product.categorySlug === 'sets').length,
  },
];

/** Pattern filters sit beside the categories, not inside the taxonomy. */
export const storePatterns = ['چهارخانه', 'راه‌راه', 'ساده'] as const;

/**
 * Photo that belongs to a category. Matches the preview taxonomy by slug or by
 * Persian title, because seeded rows use the title as their slug, so a
 * category never borrows the photo of an unrelated category.
 */
export function categoryImage(slug: string, title?: string | null): string | null {
  const preview = storeCategories.find(
    (category) => category.slug === slug || (title ? category.title === title : false)
  );
  if (preview?.image) return preview.image;
  const product = fallbackProducts.find(
    (item) =>
      item.categorySlug === slug ||
      item.category === slug ||
      (title ? item.category === title : false)
  );
  return product?.image ?? null;
}

/** Photo for a pattern filter, taken from a real product that carries that pattern. */
export function patternImage(pattern: string): string | null {
  return fallbackProducts.find((product) => product.badge === pattern)?.image ?? null;
}

/** Category links always carry the stable slug, never the Persian title. */
export function categoryHref(slug: string): string {
  return `/products?category=${encodeURIComponent(slug)}`;
}

export function patternHref(pattern: string): string {
  return `/products?pattern=${encodeURIComponent(pattern)}`;
}

type DatabaseProduct = {
  slug: string;
  title: string;
  description: string | null;
  category: { slug: string; title: string } | null;
  pattern: string | null;
  basePrice: number;
  images: string;
  createdAt?: Date;
  variants?: Array<{
    id?: string;
    colorHex: string;
    colorName?: string;
    size: string;
    stock: number;
    priceDiff: number;
  }>;
};

function toRecord(product: DatabaseProduct): CatalogProductRecord {
  return {
    slug: product.slug,
    title: product.title,
    description: product.description,
    category: product.category?.title ?? product.category?.slug ?? 'عمومی',
    categorySlug: product.category?.slug ?? product.category?.title ?? null,
    pattern: product.pattern,
    basePrice: product.basePrice,
    images: product.images,
    createdAt: product.createdAt?.toISOString(),
    variants: (product.variants ?? []).map((v) => ({
      id: v.id,
      colorHex: v.colorHex,
      colorName: v.colorName,
      size: v.size,
      stock: v.stock,
      priceDiff: v.priceDiff,
    })),
  };
}

/**
 * Single source of truth for the public catalog.
 * Prefers live database products and falls back to the bundled preview catalog
 * only when the database is unavailable or empty.
 *
 * @param limit - Maximum number of products to return (default 100, max 500).
 * Prevents unbounded memory growth on large catalogs.
 */
export async function getCatalogProducts(limit = 100): Promise<HavenProduct[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 500);

  if (isDatabaseConfigured()) {
    try {
      const dbProducts = await withPrismaRetry(async (prisma) => {
        return prisma.product.findMany({
          where: { isActive: true },
          include: { variants: true, category: true },
          orderBy: { createdAt: 'desc' },
          take: safeLimit,
        });
      });
      if (dbProducts.length > 0) {
        return dbProducts.map((product) => toHavenProduct(toRecord(product)));
      }
    } catch (error) {
      console.error('Public catalog fetch failed, falling back to preview catalog:', error);
    }
  }
  return fallbackProducts.slice(0, safeLimit);
}

/**
 * Resolves a product for the detail page. Database wins over the preview catalog
 * so seeded prices, stock and variants are always the ones customers see.
 */
export async function getProductBySlug(slug: string): Promise<HavenProduct | undefined> {
  if (isDatabaseConfigured()) {
    try {
      const dbProduct = await withPrismaRetry(async (prisma) => {
        return prisma.product.findUnique({
          where: { slug },
          include: { variants: true, category: true },
        });
      });
      if (dbProduct?.isActive) {
        return toHavenProduct(toRecord(dbProduct));
      }
    } catch (error) {
      console.error('Public product fetch failed, falling back to preview catalog:', error);
    }
  }
  return fallbackProducts.find((product) => product.slug === slug);
}

export async function getRelatedProducts(slug: string, limit = 4): Promise<HavenProduct[]> {
  const catalog = await getCatalogProducts();
  return catalog.filter((product) => product.slug !== slug).slice(0, limit);
}

/**
 * Dynamic category catalogue for the storefront. Reads the managed taxonomy
 * from the database and falls back to the bundled preview categories when empty.
 */
export async function getCategories(): Promise<StoreCategory[]> {
  if (isDatabaseConfigured()) {
    try {
      const categoriesWithCounts = await withPrismaRetry(async (prisma) => {
        return prisma.category.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
          include: {
            _count: {
              select: { products: { where: { isActive: true } } },
            },
          },
        });
      });
      if (categoriesWithCounts.length > 0) {
        return categoriesWithCounts.map((category) => ({
          id: category.id,
          slug: category.slug,
          title: category.title,
          description: category.description,
          image: category.image,
          isActive: category.isActive,
          sortOrder: category.sortOrder,
          productCount: category._count.products,
        }));
      }
    } catch (error) {
      console.error('Public categories fetch failed, falling back to preview categories:', error);
    }
  }
  return storeCategories;
}
