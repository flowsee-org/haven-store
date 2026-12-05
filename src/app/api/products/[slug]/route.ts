import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseImagesJson } from '@/lib/validation/product';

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
    console.error('Public product GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت اطلاعات محصول.' },
      { status: 500 }
    );
  }
}
