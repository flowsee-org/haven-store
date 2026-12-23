import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import {
  isPaidOrderStatus,
  normalizeOrderStatus,
  orderStatusLabel,
  paymentMethodLabel,
  type OrderStatus,
} from '@/lib/admin/order-status';

export const dynamic = 'force-dynamic';

/**
 * GET /api/account/orders
 *
 * Order history for the signed-in customer. Orders are matched by the phone of
 * the account that placed them (Order.accountPhone), so every device signed in
 * with the same number sees the same orders and their live status.
 *
 * In preview mode (no database) the browser's local orders are the history, so
 * this returns an empty list flagged with `preview: true`.
 */
export async function GET(req: NextRequest) {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!claims) {
    return NextResponse.json({ error: 'برای دیدن سفارش‌ها وارد حساب شو.' }, { status: 401 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ orders: [], preview: true });
  }

  try {
    const orders = await prisma.order.findMany({
      where: { accountPhone: claims.phone },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { items: true },
    });

    return NextResponse.json(
      {
        orders: orders.map((order) => {
          const status: OrderStatus = normalizeOrderStatus(order.status) ?? 'PENDING_PAYMENT';
          return {
            orderNumber: order.orderNumber,
            status,
            statusLabel: orderStatusLabel(order.status),
            totalToman: order.totalAmount,
            createdAt: order.createdAt.toISOString(),
            paymentMethod: order.paymentMethod,
            paymentMethodLabel: paymentMethodLabel(order.paymentMethod),
            isPaid: isPaidOrderStatus(order.status),
            canPay: status === 'PENDING_PAYMENT' || status === 'PAYMENT_FAILED',
            deliverySlot: order.deliverySlot,
            items: order.items.map((item) => ({
              name: item.title,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              colorName: item.colorName,
              size: item.size,
            })),
          };
        }),
      },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } }
    );
  } catch (error) {
    console.error('Account orders GET failed:', error);
    return NextResponse.json({ error: 'دریافت سفارش‌ها انجام نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
