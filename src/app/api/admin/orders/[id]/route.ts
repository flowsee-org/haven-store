import { revalidatePath } from 'next/cache';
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
import { restoreOrderStock } from '@/lib/orders/restock';
import { releaseDiscountUse } from '@/lib/orders/discount-use';
import {
  buildOrderStatusNotification,
  buildTrackingNotification,
} from '@/lib/notifications-server';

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

export async function PATCH(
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

  const payload = body as { trackingNumber?: unknown; shippingCarrier?: unknown } | null;
  const hasTrackingNumber = Boolean(payload && 'trackingNumber' in payload);
  const hasShippingCarrier = Boolean(payload && 'shippingCarrier' in payload);
  if (!hasTrackingNumber && !hasShippingCarrier) {
    return NextResponse.json({ error: 'اطلاعات رهگیری ارسال نشده است.' }, { status: 400 });
  }

  let trackingNumber: string | null | undefined;
  if (hasTrackingNumber && payload) {
    if (payload.trackingNumber !== null && typeof payload.trackingNumber !== 'string') {
      return NextResponse.json({ error: 'کد رهگیری معتبر نیست.' }, { status: 400 });
    }
    const value = typeof payload.trackingNumber === 'string' ? payload.trackingNumber.trim() : '';
    if (value.length > 100) {
      return NextResponse.json({ error: 'کد رهگیری حداکثر ۱۰۰ کاراکتر است.' }, { status: 400 });
    }
    trackingNumber = value || null;
  }

  let shippingCarrier: string | null | undefined;
  if (hasShippingCarrier && payload) {
    if (payload.shippingCarrier !== null && typeof payload.shippingCarrier !== 'string') {
      return NextResponse.json({ error: 'نام شرکت پست معتبر نیست.' }, { status: 400 });
    }
    const value = typeof payload.shippingCarrier === 'string' ? payload.shippingCarrier.trim() : '';
    if (value.length > 80) {
      return NextResponse.json({ error: 'نام شرکت پست حداکثر ۸۰ کاراکتر است.' }, { status: 400 });
    }
    shippingCarrier = value || null;
  }

  try {
    const existing = await prisma.order.findUnique({
      where: { orderNumber: id },
      include: { items: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'سفارش یافت نشد.' }, { status: 404 });
    }

    const status = normalizeOrderStatus(existing.status);
    if (status !== 'PAID' && status !== 'PROCESSING') {
      return NextResponse.json(
        { error: 'کد رهگیری فقط برای سفارش‌های پرداخت‌شده یا در حال آماده‌سازی قابل ثبت است.' },
        { status: 409 }
      );
    }

    const trackingChanged = Boolean(trackingNumber && trackingNumber !== existing.trackingNumber);
    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { orderNumber: id },
        data: {
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
          ...(shippingCarrier !== undefined ? { shippingCarrier } : {}),
        },
        include: { items: true },
      });

      if (trackingChanged) {
        const notification = buildTrackingNotification(
          existing,
          shippingCarrier !== undefined ? shippingCarrier : existing.shippingCarrier
        );
        if (notification) await tx.notification.create({ data: notification });
      }

      return order;
    });

    return NextResponse.json({
      order: {
        ...updated,
        statusLabel: orderStatusLabel(updated.status),
        paymentMethodLabel: paymentMethodLabel(updated.paymentMethod),
        paid: isPaidOrderStatus(updated.status),
      },
    });
  } catch (error) {
    console.error('Admin order tracking PATCH failed:', error);
    return NextResponse.json({ error: 'ذخیره اطلاعات رهگیری انجام نشد.' }, { status: 500 });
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
        await restoreOrderStock(tx, existing.items);
        if (shouldRestock) await releaseDiscountUse(tx, existing.discountCode);
      }

      const updated = await tx.order.update({
        where: { orderNumber: id },
        data: {
          status: toStatus,
          ...(willBePaid && !wasPaid
            ? { paidAt: new Date(), paymentMethod: existing.paymentMethod ?? 'MANUAL' }
            : {}),
        },
        include: { items: true },
      });

      const notification = buildOrderStatusNotification(existing, toStatus);
      if (notification) await tx.notification.create({ data: notification });

      return updated;
    });

    if (shouldRestock) {
      // Stock came back: cached product pages must show it as available again.
      try {
        revalidatePath('/');
        revalidatePath('/products');
        revalidatePath('/products/[slug]', 'page');
      } catch (revalidateError) {
        console.error('Storefront revalidation failed:', revalidateError);
      }
    }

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
