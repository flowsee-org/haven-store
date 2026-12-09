import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseImagesJson } from '@/lib/validation/product';
import { isDatabaseConfigured } from '@/lib/catalog';
import { products as fallbackProducts } from '@/lib/mock-products';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      try {
        const products = await prisma.product.findMany({
          where: { isActive: true },
          include: { variants: true },
          orderBy: { createdAt: 'desc' },
        });

        const formatted = products.map((product) => ({
          ...product,
          images: parseImagesJson(product.images),
        }));

        return NextResponse.json({ products: formatted });
      } catch (error) {
        console.error('Public products DB fetch failed, falling back to mock:', error);
      }
    }

    const formatted = fallbackProducts.map((product) => ({
      id: product.slug,
      slug: product.slug,
      title: product.name,
      description: product.description,
      category: product.category,
      categorySlug: product.categorySlug,
      pattern: product.badge,
      basePrice: product.price || 0,
      images: product.gallery,
      isActive: true,
      variants: product.variants,
    }));

    return NextResponse.json({ products: formatted });
  } catch (error) {
    console.error('Public products GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت محصولات فروشگاه.' },
      { status: 500 }
    );
  }
}
