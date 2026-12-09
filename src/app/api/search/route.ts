import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { products as fallbackProducts } from '@/lib/mock-products';
import { toHavenProduct, type CatalogProductRecord, isDatabaseConfigured } from '@/lib/catalog';
import { searchProducts, productMatchesTerm, MAX_SEARCH_RESULTS } from '@/lib/search';

export const dynamic = 'force-dynamic';

function toCatalogRecord(product: {
  slug: string;
  title: string;
  description: string | null;
  category: { slug: string; title: string } | null;
  pattern: string | null;
  basePrice: number;
  images: string;
  variants: Array<{ id?: string; colorHex: string; colorName?: string; size: string; stock: number; priceDiff: number }>;
}): CatalogProductRecord {
  return {
    slug: product.slug,
    title: product.title,
    description: product.description,
    category: product.category?.title ?? product.category?.slug ?? 'عمومی',
    categorySlug: product.category?.slug ?? product.category?.title ?? null,
    pattern: product.pattern,
    basePrice: product.basePrice,
    images: product.images,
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

async function fetchSearchProducts(term: string) {
  if (!term.trim()) return [];

  if (isDatabaseConfigured()) {
    try {
      const products = await prisma.product.findMany({
        where: { isActive: true },
        include: { variants: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return products
        .map((product) => toHavenProduct(toCatalogRecord(product as any)))
        .filter((product) => productMatchesTerm(product, term))
        .slice(0, MAX_SEARCH_RESULTS);
    } catch (error) {
      console.error('Search DB fetch failed:', error);
    }
  }

  return searchProducts(fallbackProducts, term);
}

/** Fast live-search endpoint used by the header search dropdown. */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get('q') ?? '';

  try {
    const results = await fetchSearchProducts(q);
    return NextResponse.json({ query: q, results, count: results.length });
  } catch (error) {
    console.error('Search failed:', error);
    return NextResponse.json(
      { error: 'جستجو انجام نشد. اتصالت را بررسی کن و دوباره تلاش کن.' },
      { status: 500 }
    );
  }
}
