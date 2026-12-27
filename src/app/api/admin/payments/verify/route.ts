import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/require-admin';
import { prisma } from '@/lib/prisma';
import { normalizeOrderStatus } from '@/lib/admin/order-status';
import { buildOrderStatusNotification } from '@/lib/notifications-server';
import { z } from 'zod';
import { sendSms } from '@/lib/sms';
import { sendEmail, orderConfirmationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const verifyPaymentSchema = z.object({
  orderNumber: z.string().min(1, 'شماره سفارش الزامی است.'),
  action: z.enum(['approve', 'reject']),
  adminNote: z.string().optional(),
});

/**
 * POST /api/admin/payments/verify
 *
 * Approves or rejects a card-to-card payment.
 * - approve: moves order to PAID, sets paidAt and verifier info
 * - reject: moves order to PAYMENT_FAILED (can be retried)
 *
 * Sends instant SMS/Email notification to customer (feature 4).
 */
export async function POST(req: NextRequest) {
  const authError = await requireAdminAuth(req);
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

    if (normalizeOrderStatus(order.status) !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: 'این سفارش در حالت تایید پرداخت نیست.' },
        { status: 409 }
      );
    }

    const now = new Date();

    if (action === 'approve') {
      const updated = await prisma.$transaction(async (tx) => {
        const next = await tx.order.update({
          where: { orderNumber },
          data: {
            status: 'PAID',
            paidAt: now,
            paymentVerifiedBy: 'admin',
            paymentVerifiedAt: now,
          },
          include: { items: true },
        });
        const notification = buildOrderStatusNotification(order, 'PAID');
        if (notification) await tx.notification.create({ data: notification });
        return next;
      });

      // Instant notification to customer (feature 4)
      void sendPaymentNotification(updated, 'approved').catch((err) => {
        console.error('Payment approval notification failed:', err);
      });

      return NextResponse.json({
        ok: true,
        order: updated,
        message: 'پرداخت تایید و سفارش به وضعیت پرداخت‌شده تغییر یافت.',
      });
    }

    // reject
    const updated = await prisma.$transaction(async (tx) => {
      const next = await tx.order.update({
        where: { orderNumber },
        data: {
          status: 'PAYMENT_FAILED',
        },
        include: { items: true },
      });
      const notification = buildOrderStatusNotification(order, 'PAYMENT_FAILED');
      if (notification) await tx.notification.create({ data: notification });
      return next;
    });

    // Instant notification to customer (feature 4)
    void sendPaymentNotification(updated, 'rejected').catch((err) => {
      console.error('Payment rejection notification failed:', err);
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

/**
 * Send instant SMS/Email notification to customer when payment is approved/rejected (feature 4).
 */
async function sendPaymentNotification(
  order: {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    orderNumber: string;
    totalAmount: number;
    status: string;
  },
  action: 'approved' | 'rejected'
) {
  const customerName = order.customerName ?? 'مشتری محترم';
  const orderNumber = order.orderNumber;
  const amountToman = order.totalAmount;

  if (action === 'approved') {
    // SMS notification
    if (order.customerPhone) {
      await sendSms({
        to: order.customerPhone,
        message: `سلام ${customerName} 👋\nسفارش ${orderNumber} تأیید شد و داریم آماده‌اش می‌کنیم.\nمبلغ: ${amountToman.toLocaleString('fa-IR')} تومان`,
      }).catch((err) => console.error('SMS approval notification failed:', err));
    }

    // Email notification
    if (order.customerEmail) {
      await sendEmail({
        ...orderConfirmationEmail({
          orderNumber,
          customerName,
          totalAmount: amountToman,
          items: [],
        }),
        to: order.customerEmail,
      }).catch((err) => console.error('Email approval notification failed:', err));
    }
  } else {
    // Rejection notification via SMS
    if (order.customerPhone) {
      await sendSms({
        to: order.customerPhone,
        message: `سلام ${customerName} 👋\nمتأسفانه پرداخت سفارش ${orderNumber} تأیید نشد. یک بار دیگه تلاش کن یا با ما تماس بگیر.`,
      }).catch((err) => console.error('SMS rejection notification failed:', err));
    }
  }
}
