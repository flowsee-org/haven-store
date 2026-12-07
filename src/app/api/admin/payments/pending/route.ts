import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const verifyPaymentSchema = z.object({
  orderNumber: z.string().min(1, 'شماره سفارش الزامی است.'),
  action: z.enum(['approve', 'reject']),
  adminNote: z.string().optional(),
});

/**
 * GET /api/admin/payments/pending
 *
 * Lists all card-to-card orders awaiting admin verification.
 * Includes receipt details so the admin can review proof of transfer.
 */
export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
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
        totalAmount: true,
        paymentReference: true,
        merchantCardPan: true,
        receiptUrl: true,
        receiptReference: true,
        paymentExpiredAt: true,
        createdAt: true,
        items: {
          select: { title: true, quantity: true, unitPrice: true },
        },
      },
    });

    // Mark expired orders.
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

/**
 * POST /api/admin/payments/verify
 *
 * Approves or rejects a card-to-card payment.
 * - approve: moves order to PAID, sets paidAt and verifier info
 * - reject: moves order to PAYMENT_FAILED (can be retried)
 */
export async function POST(req: NextRequest) {
  const authError = requireAdminAuth(req);
  if (authError) return authError;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = verifyPaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'درخواست تایید نامعتبر است.' },
      { status: 422 }
    );
  }

  const { orderNumber, action, adminNote } = parsed.data;

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارش یافت نشد.' }, { status: 404 });
    }

    if (order.paymentMethod !== 'CARD_TO_CARD') {
      return NextResponse.json(
        { error: 'این سفارش با روش کارت به کارت پرداخت نشده است.' },
        { status: 409 }
      );
    }

    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: 'این سفارش در حالت تایید پرداخت نیست.' },
        { status: 409 }
      );
    }

    const now = new Date();

    if (action === 'approve') {
      const updated = await prisma.order.update({
        where: { orderNumber },
        data: {
          status: 'PAID',
          paidAt: now,
          paymentVerifiedBy: 'admin',
          paymentVerifiedAt: now,
        },
        include: { items: true },
      });

      return NextResponse.json({
        ok: true,
        order: updated,
        message: 'پرداخت تایید و سفارش به وضعیت پرداخت‌شده تغییر یافت.',
      });
    }

    // reject
    const updated = await prisma.order.update({
      where: { orderNumber },
      data: {
        status: 'PAYMENT_FAILED',
      },
      include: { items: true },
    });

    return NextResponse.json({
      ok: true,
      order: updated,
      message: 'پرداخت رد شد. مشتری می‌تواند دوباره تلاش کند.',
    });
  } catch (error) {
    console.error('Admin payment verify failed:', error);
    return NextResponse.json({ error: 'خطا در تایید پرداخت.' }, { status: 500 });
  }
}
