import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { serializeStockAlert } from '@/lib/admin/stock-alerts';
import { buildStockAlertNotification } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

/** Marks a stock-alert request as notified (or back to pending). */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'شناسه درخواست نامعتبر است.' },
      { status: 400, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'بدنه درخواست JSON معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const notified = (body as { notified?: unknown } | null)?.notified;
  if (typeof notified !== 'boolean') {
    return NextResponse.json(
      { error: 'وضعیت درخواست معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ preview: true, alert: null }, { headers: NO_STORE });
  }

  try {
    const existing = await prisma.stockAlert.findUnique({
      where: { id },
      include: { product: { select: { slug: true, title: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: 'درخواست مورد نظر پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }

    const alert = await prisma.$transaction(async (tx) => {
      const updated = await tx.stockAlert.update({
        where: { id },
        data: { notifiedAt: notified ? new Date() : null },
        include: { product: { select: { slug: true, title: true } } },
      });

      if (notified && !existing.notifiedAt) {
        const notification = buildStockAlertNotification(existing, existing.product);
        if (notification) await tx.notification.create({ data: notification });
      }

      return updated;
    });
    return NextResponse.json({ alert: serializeStockAlert(alert) }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json(
        { error: 'درخواست مورد نظر پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }
    console.error('Admin stock alert PATCH failed:', error);
    return NextResponse.json(
      { error: 'تغییر وضعیت درخواست انجام نشد.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/** Deletes one stock-alert request after the size has been restocked. */
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'شناسه درخواست نامعتبر است.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ preview: true, success: true }, { headers: NO_STORE });
  }

  try {
    await prisma.stockAlert.delete({ where: { id } });
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json(
        { error: 'درخواست مورد نظر پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }
    console.error('Admin stock alert DELETE failed:', error);
    return NextResponse.json(
      { error: 'حذف درخواست انجام نشد.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
