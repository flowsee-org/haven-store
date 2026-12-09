import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'category';
}

function toCategoryJson(category: {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  image: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: category.id,
    slug: category.slug,
    title: category.title,
    description: category.description,
    image: category.image,
    isActive: category.isActive,
    sortOrder: category.sortOrder,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

export async function GET(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  try {
    const categories = await prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { title: 'asc' }],
      include: { _count: { select: { products: true } } },
    });

    return NextResponse.json({
      categories: categories.map(({ _count, ...category }) => ({
        ...category,
        productCount: _count.products,
      })),
      count: categories.length,
    });
  } catch (error) {
    console.error('Admin categories GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت دسته‌بندی‌های محصولات.' },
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

  const data = (body ?? {}) as {
    slug?: string;
    title?: string;
    description?: string;
    image?: string;
    isActive?: boolean;
    sortOrder?: number;
  };

  const title = (data.title ?? '').trim();
  if (!title) {
    return NextResponse.json({ error: 'نام دسته‌بندی الزامی است.' }, { status: 400 });
  }

  // Resolve slug collision by appending a counter if the slug already exists
  let slug = (data.slug ?? slugify(title)).trim();
  let counter = 1;
  while (true) {
    const existing = await prisma.category.findUnique({ where: { slug } });
    if (!existing) break;
    slug = `${(data.slug ?? slugify(title)).trim()}-${counter}`;
    counter += 1;
    if (counter > 100) {
      return NextResponse.json(
        { error: 'نمی‌توانSlug یکتایی برای این دسته‌بندی تولید کرد.' },
        { status: 400 }
      );
    }
  }

  try {
    const category = await prisma.category.create({
      data: {
        slug,
        title,
        description: data.description?.trim() || null,
        image: data.image?.trim() || null,
        isActive: data.isActive ?? true,
        sortOrder: data.sortOrder ?? 0,
      },
    });

    const withCount = await prisma.category.findUnique({
      where: { id: category.id },
      include: { _count: { select: { products: true } } },
    });

    return NextResponse.json(
      { category: withCount ? { ...withCount, productCount: withCount._count.products } : category },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return NextResponse.json({ error: 'دسته‌بندی با این شناسه یکتا وجود دارد.' }, { status: 409 });
    }
    console.error('Admin category POST failed:', error);
    return NextResponse.json({ error: 'دسته‌بندی ثبت نشد. عنوان را بررسی کن و دوباره تلاش کن.' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id') ?? '';
  if (!id) {
    return NextResponse.json({ error: 'شناسه دسته‌بندی الزامی است.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const data = (body ?? {}) as {
    slug?: string;
    title?: string;
    description?: string;
    image?: string;
    isActive?: boolean;
    sortOrder?: number;
  };

  try {
    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(data.slug !== undefined ? { slug: data.slug.trim() } : {}),
        ...(data.title !== undefined ? { title: data.title.trim() } : {}),
        ...(data.description !== undefined ? { description: data.description.trim() || null } : {}),
        ...(data.image !== undefined ? { image: data.image.trim() || null } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      },
    });

    const withCount = await prisma.category.findUnique({
      where: { id: updated.id },
      include: { _count: { select: { products: true } } },
    });

    return NextResponse.json({
      category: withCount ? { ...withCount, productCount: withCount._count.products } : updated,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'دسته‌بندی مورد نظر یافت نشد.' }, { status: 404 });
    }
    console.error('Admin category PUT failed:', error);
    return NextResponse.json({ error: 'دسته‌بندی به‌روز نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id') ?? '';
  if (!id) {
    return NextResponse.json({ error: 'شناسه دسته‌بندی الزامی است.' }, { status: 400 });
  }

  try {
    const categoryWithProducts = await prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });

    if (!categoryWithProducts) {
      return NextResponse.json({ error: 'دسته‌بندی مورد نظر یافت نشد.' }, { status: 404 });
    }

    if (categoryWithProducts._count.products > 0) {
      return NextResponse.json(
        { error: 'این دسته‌بندی محصول دارد و حذف نمی‌شود. اول محصولاتش را به دسته‌بندی دیگری منتقل کن.' },
        { status: 409 }
      );
    }

    await prisma.category.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'دسته‌بندی مورد نظر یافت نشد.' }, { status: 404 });
    }
    console.error('Admin category DELETE failed:', error);
    return NextResponse.json({ error: 'دسته‌بندی حذف نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
