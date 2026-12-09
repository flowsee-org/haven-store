import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/payments/cancel-expired
 *
 * Cancels card-to-card orders whose payment deadline has passed.
 * Restores reserved stock so the products can be sold again.
 *
 * Intended to be called by a cron job (e.g. every 15 minutes) or on demand.
 */
export async function POST(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  try {
    const now = new Date();

    // Find pending card-to-card orders whose payment deadline has passed.
    const expiredOrders = await prisma.order.findMany({
      where: {
        paymentMethod: 'CARD_TO_CARD',
        status: 'PENDING_PAYMENT',
        paymentExpiredAt: { lt: now },
      },
      include: { items: true },
    });

    if (expiredOrders.length === 0) {
      return NextResponse.json({
        ok: true,
        cancelledCount: 0,
        message: 'سفارشی منقضی شده برای لغو وجود ندارد.',
      });
    }

    const cancelled = await prisma.$transaction(async (tx) => {
      const results = [];

      for (const order of expiredOrders) {
        // Restore stock for each item.
        for (const item of order.items) {
          await tx.productVariant.updateMany({
            where: {
              productId: item.productId,
              size: item.size,
              colorName: item.colorName,
            },
            data: {
              stock: { increment: item.quantity },
            },
          });
        }

        const updated = await tx.order.update({
          where: { orderNumber: order.orderNumber },
          data: { status: 'CANCELLED' },
        });

        results.push(updated);
      }

      return results;
    });

    return NextResponse.json({
      ok: true,
      cancelledCount: cancelled.length,
      cancelledOrders: cancelled.map((o) => o.orderNumber),
      message: `${cancelled.length} سفارش منقضی شده لغو و موجودی بازگشت داده شد.`,
    });
  } catch (error) {
    console.error('Cancel expired payments failed:', error);
    return NextResponse.json(
      { error: 'خطا در لغو سفارش‌های منقضی شده.' },
      { status: 500 }
    );
  }
}
