import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { Prisma } from '@prisma/client';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import {
  parseImagesJson,
  productPayloadSchema,
  slugifyProductTitle,
} from '@/lib/validation/product';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  try {
    const products = await prisma.product.findMany({
      include: { variants: true, category: true },
      orderBy: { createdAt: 'desc' },
    });

    const formatted = products.map((product) => ({
      ...product,
      images: parseImagesJson(product.images),
      category: product.category?.title ?? product.category?.slug ?? '',
      categorySlug: product.category?.slug ?? product.category?.title ?? null,
    }));

    return NextResponse.json(
      { products: formatted },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Admin products GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت لیست محصولات.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = productPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات محصول معتبر نیست.' },
      { status: 400 }
    );
  }

  const { title, slug, description, category, pattern, basePrice, images, isActive, variants } =
    parsed.data;

  try {
    const finalSlug = slugifyProductTitle(title, slug);

    const categoryRecord = await prisma.category.findUnique({
      where: { slug: category },
    });
    if (!categoryRecord) {
      return NextResponse.json(
        { error: 'دسته‌بندی یافت نشد. ابتدا دسته‌بندی را بسازید.' },
        { status: 400 }
      );
    }

    const created = await prisma.product.create({
      data: {
        title,
        slug: finalSlug,
        description,
        category: { connect: { slug: categoryRecord.slug } },
        pattern,
        basePrice,
        images: JSON.stringify(images),
        isActive,
        variants: {
          create: variants.map((variant) => ({
            colorName: variant.colorName,
            colorHex: variant.colorHex,
            size: variant.size,
            stock: variant.stock,
            priceDiff: variant.priceDiff,
          })),
        },
      },
      include: { variants: true, category: true },
    });

    // New product: refresh the cached storefront listings.
    try {
      revalidatePath('/');
      revalidatePath('/products');
    } catch (revalidateError) {
      console.error('Storefront revalidation failed:', revalidateError);
    }

    return NextResponse.json(
      {
        product: {
          ...created,
          images: parseImagesJson(created.images),
          category: created.category?.title ?? created.category?.slug ?? '',
          categorySlug: created.category?.slug ?? created.category?.title ?? null,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json(
        { error: 'محصولی با این شناسه یکتا (اسلاگ) یا تنوع تکراری از قبل وجود دارد.' },
        { status: 409 }
      );
    }
    console.error('Admin products POST failed:', error);
    return NextResponse.json(
      { error: 'خطا در ثبت محصول جدید.' },
      { status: 500 }
    );
  }
}
