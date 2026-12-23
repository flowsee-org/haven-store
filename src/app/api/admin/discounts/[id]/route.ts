import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { discountCodeUpdateSchema } from '@/lib/validation/discount';

export const dynamic = 'force-dynamic';

type DiscountStatus = 'active' | 'expired' | 'used-up' | 'inactive';

const STATUS_LABELS: Record<DiscountStatus, string> = {
  active: 'فعال',
  expired: 'منقضی شده',
  'used-up': 'سقف استفاده پر شده',
  inactive: 'غیرفعال',
};

interface DiscountRow {
  id: string;
  code: string;
  percent: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: Date | null;
  isActive: boolean;
  createdAt: Date;
}

function discountStatus(row: DiscountRow, now = new Date()): DiscountStatus {
  if (!row.isActive) return 'inactive';
  if (row.expiresAt && row.expiresAt.getTime() <= now.getTime()) return 'expired';
  if (row.maxUses !== null && row.usedCount >= row.maxUses) return 'used-up';
  return 'active';
}

function serializeDiscount(row: DiscountRow) {
  const status = discountStatus(row);
  return {
    id: row.id,
    code: row.code,
    percent: row.percent,
    maxUses: row.maxUses,
    usedCount: row.usedCount,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    isActive: row.isActive,
    status,
    statusLabel: STATUS_LABELS[status],
    createdAt: row.createdAt.toISOString(),
  };
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'شناسه کد تخفیف نامعتبر است.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = discountCodeUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات کد تخفیف معتبر نیست.' },
      { status: 400 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'برای مدیریت کدهای تخفیف باید پایگاه‌داده فعال باشد.' },
      { status: 503 }
    );
  }

  const { code, percent, maxUses, expiresAt, isActive, resetUsedCount } = parsed.data;

  try {
    const updated = await prisma.discountCode.update({
      where: { id },
      data: {
        code,
        percent,
        maxUses,
        expiresAt,
        isActive,
        ...(resetUsedCount ? { usedCount: 0 } : {}),
      },
    });

    return NextResponse.json({ discount: serializeDiscount(updated) });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') {
        return NextResponse.json({ error: 'کد تخفیف مورد نظر پیدا نشد.' }, { status: 404 });
      }
      if (error.code === 'P2002') {
        return NextResponse.json(
          { error: 'این کد تخفیف از قبل وجود دارد. کد دیگری انتخاب کن.' },
          { status: 409 }
        );
      }
    }
    console.error('Admin discount PUT failed:', error);
    return NextResponse.json({ error: 'خطا در به‌روزرسانی کد تخفیف.' }, { status: 500 });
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
    return NextResponse.json({ error: 'شناسه کد تخفیف نامعتبر است.' }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'برای مدیریت کدهای تخفیف باید پایگاه‌داده فعال باشد.' },
      { status: 503 }
    );
  }

  try {
    await prisma.discountCode.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'کد تخفیف مورد نظر پیدا نشد.' }, { status: 404 });
    }
    console.error('Admin discount DELETE failed:', error);
    return NextResponse.json({ error: 'خطا در حذف کد تخفیف.' }, { status: 500 });
  }
}
