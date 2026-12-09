import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import {
  allowedNextStatuses,
  isPaidOrderStatus,
  isTransitionAllowed,
  normalizeOrderStatus,
  ORDER_STATUS_LABELS,
  orderStatusLabel,
  paymentMethodLabel,
} from '@/lib/admin/order-status';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authError = await requireAdminAuth(_req);
  if (authError) return authError;

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json({ error: 'شماره سفارش نامعتبر است.' }, { status: 400 });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber: id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارش یافت نشد.' }, { status: 404 });
    }

    return NextResponse.json(
      {
        order: {
          ...order,
          statusLabel: orderStatusLabel(order.status),
          paymentMethodLabel: paymentMethodLabel(order.paymentMethod),
          paid: isPaidOrderStatus(order.status),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Admin order GET failed:', error);
    return NextResponse.json({ error: 'خطا در دریافت سفارش.' }, { status: 500 });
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
    return NextResponse.json({ error: 'شماره سفارش نامعتبر است.' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const status = (body as { status?: unknown } | null)?.status;
  if (typeof status !== 'string' || !normalizeOrderStatus(status)) {
    return NextResponse.json({ error: 'وضعیت سفارش معتبر نیست.' }, { status: 400 });
  }

  try {
    const existing = await prisma.order.findUnique({
      where: { orderNumber: id },
      include: { items: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'سفارش یافت نشد.' }, { status: 404 });
    }

    const fromStatus = normalizeOrderStatus(existing.status);
    const toStatus = normalizeOrderStatus(status);

    if (!fromStatus || !toStatus) {
      return NextResponse.json({ error: 'وضعیت سفارش معتبر نیست.' }, { status: 400 });
    }

    // Re-selecting the current status is a no-op, not an error.
    if (fromStatus === toStatus) {
      return NextResponse.json(
        {
          order: {
            ...existing,
            statusLabel: orderStatusLabel(existing.status),
            paymentMethodLabel: paymentMethodLabel(existing.paymentMethod),
            paid: isPaidOrderStatus(existing.status),
          },
          unchanged: true,
        },
        { status: 200 }
      );
    }

    if (!isTransitionAllowed(existing.status, status)) {
      const allowed = allowedNextStatuses(existing.status)
        .map((item) => ORDER_STATUS_LABELS[item])
        .join('، ');
      return NextResponse.json(
        {
          error: `تغییر وضعیت از «${orderStatusLabel(existing.status)}» به «${orderStatusLabel(
            status
          )}» مجاز نیست.${allowed ? ` وضعیت‌های مجاز: ${allowed}.` : ''}`,
          allowed: allowedNextStatuses(existing.status),
        },
        { status: 409 }
      );
    }

    const wasPaid = isPaidOrderStatus(existing.status);
    const willBePaid = isPaidOrderStatus(toStatus);
    const shouldRestock = toStatus === 'CANCELLED' || toStatus === 'REFUNDED';

    const updated = await prisma.$transaction(async (tx) => {
      if (shouldRestock) {
        // Return reserved inventory when an order is cancelled or refunded.
        // Order items store the human-readable colour name, so match the most
        // specific variant available for that product/size/colour.
        for (const item of existing.items) {
          const variant = await tx.productVariant.findFirst({
            where: {
              productId: item.productId,
              size: item.size,
              colorName: item.colorName,
            },
            select: { id: true },
          });
          if (variant) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      return tx.order.update({
        where: { orderNumber: id },
        data: {
          status: toStatus,
          ...(willBePaid && !wasPaid
            ? { paidAt: new Date(), paymentMethod: existing.paymentMethod ?? 'MANUAL' }
            : {}),
        },
        include: { items: true },
      });
    });

    return NextResponse.json(
      {
        order: {
          ...updated,
          statusLabel: orderStatusLabel(updated.status),
          paymentMethodLabel: paymentMethodLabel(updated.paymentMethod),
          paid: isPaidOrderStatus(updated.status),
        },
        restocked: shouldRestock,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Admin order PUT failed:', error);
    return NextResponse.json({ error: 'خطا در به‌روزرسانی وضعیت سفارش.' }, { status: 500 });
  }
}
