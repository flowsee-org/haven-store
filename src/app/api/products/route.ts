import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { parseImagesJson } from '@/lib/validation/product';

export const dynamic = 'force-dynamic';

export async function GET() {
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
    console.error('Public products GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت محصولات فروشگاه.' },
      { status: 500 }
    );
  }
}
