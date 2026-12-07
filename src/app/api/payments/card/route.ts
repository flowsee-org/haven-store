import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processCardPayment } from '@/lib/payments/card';

export const dynamic = 'force-dynamic';

/**
 * Online card-to-card transfer payment endpoint.
 *
 * Validates the customer's card through the Iranian banking stack (Shetab
 * Luhn + BIN) and, on success, transitions the order from
 * `PENDING_PAYMENT` to `PROCESSING` (paid / in fulfillment).
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const { orderNumber, cardNumber, cardHolder } = (body ?? {}) as {
    orderNumber?: string;
    cardNumber?: string;
    cardHolder?: string;
  };

  if (!orderNumber || !cardNumber) {
    return NextResponse.json(
      { error: 'شماره سفارش یا شماره کارت مفقود است.' },
      { status: 400 }
    );
  }

  const paymentResult = processCardPayment({ cardNumber, cardHolder });
  if (!paymentResult.valid) {
    return NextResponse.json(
      {
        error: paymentResult.error ?? 'پرداخت با کارت به کارت ناموفق بود.',
        code: 'INVALID_CARD',
      },
      { status: 422 }
    );
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارش یافت نشد.' }, { status: 404 });
    }

    if (order.status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: 'سفارشی که در این مرحله قابل پرداخت نیست.' },
        { status: 409 }
      );
    }

    const updated = await prisma.order.update({
      where: { orderNumber },
      data: {
        status: 'PROCESSING',
        paymentMethod: 'CARD_TO_CARD',
        paidAt: new Date(),
      },
      include: { items: true },
    });

    return NextResponse.json({
      order: updated,
      payment: {
        method: 'CARD_TO_CARD',
        status: 'PAID',
        bankName: paymentResult.bankName ?? undefined,
        amountToman: updated.totalAmount,
      },
    });
  } catch (error) {
    console.error('Card-to-card payment failed:', error);
    return NextResponse.json({ error: 'خطا در پرداخت با کارت به کارت.' }, { status: 500 });
  }
}
