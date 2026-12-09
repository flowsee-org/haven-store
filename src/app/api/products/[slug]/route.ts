import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseImagesJson } from '@/lib/validation/product';
import { isDatabaseConfigured } from '@/lib/catalog';
import { products as fallbackProducts } from '@/lib/mock-products';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  let decodedSlug: string;
  try {
    const { slug } = await context.params;
    decodedSlug = decodeURIComponent(slug);
  } catch {
    return NextResponse.json({ error: 'شناسه محصول نامعتبر است.' }, { status: 400 });
  }

  try {
    if (isDatabaseConfigured()) {
      try {
        const product = await prisma.product.findUnique({
          where: { slug: decodedSlug },
          include: { variants: true },
        });

        if (!product || !product.isActive) {
          return NextResponse.json({ error: 'محصول یافت نشد' }, { status: 404 });
        }

        return NextResponse.json({
          product: {
            ...product,
            images: parseImagesJson(product.images),
          },
        });
      } catch (error) {
        console.error('Public product DB fetch failed, falling back to mock:', error);
      }
    }

    const product = fallbackProducts.find((p) => p.slug === decodedSlug);
    if (!product) {
      return NextResponse.json({ error: 'محصول یافت نشد' }, { status: 404 });
    }

    return NextResponse.json({
      product: {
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
      },
    });
  } catch (error) {
    console.error('Public product GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت اطلاعات محصول.' },
      { status: 500 }
    );
  }
}
