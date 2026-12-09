import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/payments/pending
 *
 * Lists all card-to-card orders awaiting admin verification.
 * Includes receipt details so the admin can review proof of transfer.
 */
export async function GET(request: NextRequest) {
  const authError = await requireAdminAuth(request);
  if (authError) return authError;

  try {
    const orders = await prisma.order.findMany({
      where: {
        paymentMethod: 'CARD_TO_CARD',
        status: 'PENDING_PAYMENT',
      },
      orderBy: { createdAt: 'desc' },
      select: {
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        customerEmail: true,
        totalAmount: true,
        paymentReference: true,
        merchantCardPan: true,
        merchantBankName: true,
        receiptUrl: true,
        receiptReference: true,
        paymentExpiredAt: true,
        createdAt: true,
        items: {
          select: { title: true, quantity: true, unitPrice: true },
        },
      },
    });

    const now = new Date();
    const expired = orders.filter(
      (o) => o.paymentExpiredAt && o.paymentExpiredAt < now
    );

    return NextResponse.json({
      orders: orders.map((o) => ({
        ...o,
        isExpired: !!o.paymentExpiredAt && o.paymentExpiredAt < now,
      })),
      expiredCount: expired.length,
    });
  } catch (error) {
    console.error('Admin pending payments GET failed:', error);
    return NextResponse.json(
      { error: 'خطا در دریافت لیست پرداخت‌های در انتظار تایید.' },
      { status: 500 }
    );
  }
}
