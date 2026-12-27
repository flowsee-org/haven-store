import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import { normalizeOrderStatus } from '@/lib/admin/order-status';
import { restoreOrderStock } from '@/lib/orders/restock';
import { releaseDiscountUse } from '@/lib/orders/discount-use';
import { buildOrderStatusNotification } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';

/**
 * POST /api/orders/[orderNumber]/cancel
 *
 * Lets a customer cancel their own unpaid order before the payment is
 * verified. The reserved stock returns to the shelf so the item can be sold
 * again. Preview orders live in the browser, so the client cancels them itself.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    return NextResponse.json({ error: 'برای لغو سفارش وارد حساب شو.' }, { status: 401 });
  }

  const { orderNumber } = await context.params;
  if (!orderNumber || !orderNumber.trim()) {
    return NextResponse.json({ error: 'شماره سفارش نامعتبر است.' }, { status: 400 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: true, preview: true, order: { orderNumber, status: 'CANCELLED' } });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim() },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش را چک کن.' },
        { status: 404 }
      );
    }

    const ownsOrder = order.accountPhone
      ? order.accountPhone === claims.phone
      : order.customerPhone === claims.phone;
    if (!ownsOrder) {
      return NextResponse.json(
        { error: 'این سفارش متعلق به حساب تو نیست.' },
        { status: 403 }
      );
    }

    const status = normalizeOrderStatus(order.status);
    if (status !== 'PENDING_PAYMENT' && status !== 'PAYMENT_FAILED') {
      return NextResponse.json(
        { error: 'این سفارش دیگر قابل لغو نیست. وضعیت سفارش را ببین.' },
        { status: 409 }
      );
    }

    if (order.receiptUrl) {
      return NextResponse.json(
        { error: 'فیش پرداختت ثبت شده و در انتظار بررسی است؛ برای لغو با پشتیبانی تماس بگیر.' },
        { status: 409 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await restoreOrderStock(tx, order.items);
      await releaseDiscountUse(tx, order.discountCode);
      await tx.order.update({
        where: { orderNumber: order.orderNumber },
        data: { status: 'CANCELLED' },
      });
      const notification = buildOrderStatusNotification(order, 'CANCELLED');
      if (notification) await tx.notification.create({ data: notification });
    });

    return NextResponse.json({
      ok: true,
      order: { orderNumber: order.orderNumber, status: 'CANCELLED' },
      message: 'سفارشت لغو شد و موجودی‌اش به فروشگاه برگشت.',
    });
  } catch (error) {
    console.error('Customer order cancel failed:', error);
    return NextResponse.json({ error: 'لغو سفارش انجام نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
