import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { cancelExpiredOrders } from '@/lib/orders/expire';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/payments/cancel-expired
 *
 * Cancels card-to-card orders whose payment deadline has passed.
 * Restores reserved stock so the products can be sold again.
 *
 * Also runs automatically from the scheduled warm-up endpoint, so unpaid
 * orders release their stock even when no admin opens the dashboard.
 */
export async function POST(req: NextRequest) {
  const authError = await requireAdminAuth(req);
  if (authError) return authError;

  try {
    const cancelledOrders = await cancelExpiredOrders();

    return NextResponse.json({
      ok: true,
      cancelledCount: cancelledOrders.length,
      cancelledOrders,
      message:
        cancelledOrders.length === 0
          ? 'سفارشی منقضی شده برای لغو وجود ندارد.'
          : `${cancelledOrders.length} سفارش منقضی شده لغو و موجودی بازگشت داده شد.`,
    });
  } catch (error) {
    console.error('Cancel expired payments failed:', error);
    return NextResponse.json(
      { error: 'خطا در لغو سفارش‌های منقضی شده.' },
      { status: 500 }
    );
  }
}
