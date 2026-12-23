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

class ProductNotFoundError extends Error {}

/** Price, stock and visibility changed: drop the cached storefront pages. */
function refreshStorefront(productSlug: string | null | undefined) {
  try {
    revalidatePath('/');
    revalidatePath('/products');
    if (productSlug) revalidatePath(`/products/${productSlug}`);
    revalidatePath('/products/[slug]', 'page');
  } catch (error) {
    console.error('Storefront revalidation failed:', error);
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'شناسه محصول نامعتبر است.' }, { status: 400 });
  }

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
    const categoryRecord = await prisma.category.findUnique({
      where: { slug: category },
    });
    if (!categoryRecord) {
      return NextResponse.json(
        { error: 'دسته‌بندی یافت نشد. ابتدا دسته‌بندی را بسازید.' },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        select: { id: true },
      });
      if (!existing) {
        throw new ProductNotFoundError('محصول یافت نشد.');
      }

      await tx.productVariant.deleteMany({
        where: { productId: id },
      });

      return tx.product.update({
        where: { id },
        data: {
          title,
          ...(slug?.trim() ? { slug: slugifyProductTitle(title, slug) } : {}),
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
    });

    refreshStorefront(updated.slug);

    return NextResponse.json({
      product: {
        ...updated,
        images: parseImagesJson(updated.images),
        category: updated.category?.title ?? updated.category?.slug ?? '',
        categorySlug: updated.category?.slug ?? updated.category?.title ?? null,
      },
    });
  } catch (error) {
    if (error instanceof ProductNotFoundError) {
      return NextResponse.json({ error: 'محصول مورد نظر یافت نشد.' }, { status: 404 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') {
        return NextResponse.json({ error: 'محصول مورد نظر یافت نشد.' }, { status: 404 });
      }
      if (error.code === 'P2002') {
        return NextResponse.json(
          { error: 'شناسه یکتا (اسلاگ) یا تنوع محصول تکراری است.' },
          { status: 409 }
        );
      }
    }
    console.error('Admin product PUT failed:', error);
    return NextResponse.json(
      { error: 'خطا در به‌روزرسانی محصول.' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'شناسه محصول نامعتبر است.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const isActive = (body as { isActive?: unknown } | null)?.isActive;
  if (typeof isActive !== 'boolean') {
    return NextResponse.json(
      { error: 'فیلد isActive باید مقدار بولی داشته باشد.' },
      { status: 400 }
    );
  }

  try {
    const updated = await prisma.product.update({
      where: { id },
      data: { isActive },
      include: { variants: true },
    });

    refreshStorefront(updated.slug);

    return NextResponse.json({
      product: {
        ...updated,
        images: parseImagesJson(updated.images),
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'محصول مورد نظر یافت نشد.' }, { status: 404 });
    }
    console.error('Admin product PATCH failed:', error);
    return NextResponse.json({ error: 'خطا در تغییر وضعیت محصول.' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'شناسه محصول نامعتبر است.' }, { status: 400 });
  }

  try {
    await prisma.product.delete({ where: { id } });
    refreshStorefront(null);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'محصول مورد نظر یافت نشد.' }, { status: 404 });
    }
    console.error('Admin product DELETE failed:', error);
    return NextResponse.json({ error: 'خطا در حذف محصول.' }, { status: 500 });
  }
}
