import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processCardPayment } from '@/lib/payments/card';
import { formatShetabCard } from '@/lib/iranian/shetab';

export const dynamic = 'force-dynamic';

const PAYMENT_EXPIRY_MINUTES = Number(process.env.PAYMENT_EXPIRY_MINUTES ?? 120);

/**
 * Online card-to-card transfer payment endpoint.
 *
 * Validates the customer's card through the Iranian banking stack (Shetab
 * Luhn + BIN). Returns merchant bank details + a unique payment reference so
 * the customer knows exactly which account to transfer to and how much.
 *
 * In development/simulation mode a valid card auto-transitions the order to
 * PAID. In production the order moves to PENDING_PAYMENT with a deadline;
 * an admin must verify the uploaded receipt before the order is released.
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

  const isSimulation = process.env.NODE_ENV !== 'production';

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

    // Generate a unique payment reference for this order.
    const paymentReference = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

    // Payment deadline.
    const paymentExpiredAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000);

    // Merchant card details (masked for display). Configure via env.
    const merchantCardPan = process.env.MERCHANT_CARD_PAN ?? '';
    const maskedPan = merchantCardPan ? formatShetabCard(merchantCardPan, true) : undefined;

    const updateData: {
      status: string;
      paymentMethod?: string;
      paidAt?: Date;
      paymentReference?: string;
      merchantCardPan?: string;
      paymentExpiredAt?: Date;
    } = {
      status: isSimulation ? 'PAID' : 'PENDING_PAYMENT',
      paymentReference,
      paymentExpiredAt,
    };

    if (isSimulation) {
      updateData.paymentMethod = 'CARD_TO_CARD';
      updateData.paidAt = new Date();
    } else {
      updateData.merchantCardPan = merchantCardPan || undefined;
    }

    const updated = await prisma.order.update({
      where: { orderNumber },
      data: updateData,
      include: { items: true },
    });

    return NextResponse.json({
      order: updated,
      payment: {
        method: 'CARD_TO_CARD',
        status: isSimulation ? 'PAID' : 'PENDING_PAYMENT',
        simulated: isSimulation,
        bankName: paymentResult.bankName ?? undefined,
        amountToman: updated.totalAmount,
        paymentReference,
        paymentExpiredAt,
        merchantCardPan: maskedPan,
        ...(isSimulation
          ? {}
          : {
              instruction:
                'مبلغ ذکر شده را به شماره کارت comerciانت انتقال دهید و فیش پرداخت را آپلود کنید.',
            }),
      },
    });
  } catch (error) {
    console.error('Card-to-card payment failed:', error);
    return NextResponse.json({ error: 'خطا در پرداخت با کارت به کارت.' }, { status: 500 });
  }
}
