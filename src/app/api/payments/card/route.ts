import { randomBytesHex } from '@/lib/crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { processCardPayment } from '@/lib/payments/card';
import { formatShetabCard, getShetabBankInfo } from '@/lib/iranian/shetab';
import { isDatabaseConfigured } from '@/lib/catalog';
import { normalizeOrderStatus } from '@/lib/admin/order-status';
import { buildOrderStatusNotification } from '@/lib/notifications-server';

export const dynamic = 'force-dynamic';

const PAYMENT_EXPIRY_MINUTES = Number(process.env.PAYMENT_EXPIRY_MINUTES ?? 120);

/**
 * Configured merchant cards (up to 4). Each card has a PAN, bank name, and BIN.
 * When the customer pays, we try to show a card from the SAME bank as the
 * customer's card (interbank transfer = lower fees, faster settlement).
 * If no match is found, we fall back to the first configured card.
 */
interface MerchantCard {
  pan: string;
  bankName: string;
  bin?: string;
}

function loadMerchantCards(): MerchantCard[] {
  const cards: MerchantCard[] = [];

  for (let i = 1; i <= 4; i++) {
    const pan = process.env[`MERCHANT_CARD_PAN_${i}`];
    const bank = process.env[`MERCHANT_CARD_BANK_${i}`];
    const bin = process.env[`MERCHANT_CARD_BIN_${i}`];

    if (pan) {
      cards.push({
        pan: pan.replace(/[\s-]/g, ''),
        bankName: bank || 'بانک تجارت',
        bin,
      });
    }
  }

  // Fallback to legacy single card env var
  if (cards.length === 0 && process.env.MERCHANT_CARD_PAN) {
    cards.push({
      pan: process.env.MERCHANT_CARD_PAN.replace(/[\s-]/g, ''),
      bankName: 'بانک تجارت',
    });
  }

  return cards;
}

/**
 * Select the best merchant card for the customer.
 * Prefers same bank as customer's card (matched by BIN).
 */
function selectMerchantCard(
  customerCardNumber: string,
  cards: MerchantCard[]
): { pan: string; bankName: string; maskedPan: string } | null {
  if (cards.length === 0) return null;

  const customerBank = getShetabBankInfo(customerCardNumber);
  const customerBin = customerBank?.bin;

  // Try to find same bank card
  if (customerBin) {
    const sameBank = cards.find((c) => c.bin === customerBin);
    if (sameBank) {
      return {
        pan: sameBank.pan,
        bankName: sameBank.bankName,
        maskedPan: formatShetabCard(sameBank.pan, true),
      };
    }
  }

  // Fallback to first card
  const first = cards[0];
  return {
    pan: first.pan,
    bankName: first.bankName,
    maskedPan: formatShetabCard(first.pan, true),
  };
}

/**
 * Online card-to-card transfer payment endpoint.
 *
 * Validates the customer's card through the Iranian banking stack (Shetab
 * Luhn + BIN). Returns merchant bank details + a unique payment reference so
 * the customer knows exactly which account to transfer to and how much.
 *
 * Supports multiple merchant cards across different banks. When the customer's
 * card matches a merchant bank, that card is shown (same-bank transfer).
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
    return NextResponse.json({ error: 'درخواستت کامل نبود. دوباره تلاش کن.' }, { status: 400 });
  }

  const { orderNumber, cardNumber, cardHolder } = (body ?? {}) as {
    orderNumber?: string;
    cardNumber?: string;
    cardHolder?: string;
  };

  if (!orderNumber || !cardNumber) {
    return NextResponse.json(
      { error: 'شماره سفارش و شماره کارت رو وارد کن.' },
      { status: 400 }
    );
  }

  const cleanCardNumber = cardNumber.replace(/[\s-]/g, '');
  const paymentResult = processCardPayment({ cardNumber: cleanCardNumber, cardHolder });
  if (!paymentResult.valid) {
    return NextResponse.json(
      {
        error: paymentResult.error ?? 'پرداختت تکمیل نشد. شماره کارتت رو چک کن و دوباره تلاش کن.',
        code: 'INVALID_CARD',
      },
      { status: 422 }
    );
  }

  const isSimulation = process.env.NODE_ENV !== 'production';
  const merchantCards = loadMerchantCards();

  if (!isDatabaseConfigured() && process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'پرداخت فعلاً در دسترس نیست؛ سفارش در پایگاه‌داده ثبت نشده است. کمی بعد تلاش کن یا با پشتیبانی تماس بگیر.' },
      { status: 503 }
    );
  }

  // Preview mode: orders are kept in the browser when no database is set, so the
  // card is validated and the payment is confirmed straight away.
  if (!isDatabaseConfigured()) {
    const paymentReference = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytesHex(2)}`;
    const paymentExpiredAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000);
    const paidAt = new Date().toISOString();
    return NextResponse.json({
      preview: true,
      order: {
        orderNumber,
        status: 'PAID',
        paymentMethod: 'CARD_TO_CARD',
        paymentReference,
        paymentExpiredAt,
        paidAt,
      },
      payment: {
        method: 'CARD_TO_CARD',
        status: 'PAID',
        simulated: true,
        preview: true,
        bankName: paymentResult.bankName ?? undefined,
        paymentReference,
        paymentExpiredAt,
        paidAt,
      },
    });
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' }, { status: 404 });
    }

    // A rejected payment can be retried: the customer re-enters their card and
    // gets a fresh payment reference and deadline.
    const currentStatus = normalizeOrderStatus(order.status);
    const isRetry = currentStatus === 'PAYMENT_FAILED';
    if (currentStatus !== 'PENDING_PAYMENT' && !isRetry) {
      return NextResponse.json(
        { error: 'این سفارش در حال حاضر قابل پرداخت نیست. وضعیت سفارشت رو ببین.' },
        { status: 409 }
      );
    }

    // A pending order whose deadline has passed must be re-ordered so its
    // reserved stock can be released.
    if (
      currentStatus === 'PENDING_PAYMENT' &&
      !order.receiptUrl &&
      order.paymentExpiredAt &&
      new Date(order.paymentExpiredAt).getTime() < Date.now()
    ) {
      return NextResponse.json(
        { error: 'مهلت پرداخت این سفارش تمام شده. یک سفارش تازه ثبت کن.' },
        { status: 409 }
      );
    }

    // Generate a unique payment reference for this order.
    const paymentReference = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytesHex(2)}`;

    // Payment deadline.
    const paymentExpiredAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000);

    // Select best merchant card (same bank preferred)
    const selectedCard = selectMerchantCard(cleanCardNumber, merchantCards);
    const maskedPan = selectedCard?.maskedPan;
    const merchantBankName = selectedCard?.bankName;

    const updateData: {
      status: string;
      paymentMethod: string;
      paidAt?: Date;
      paymentReference?: string;
      merchantCardPan?: string;
      merchantBankName?: string;
      paymentExpiredAt?: Date;
      receiptUrl?: string | null;
      receiptReference?: string | null;
    } = {
      status: isSimulation ? 'PAID' : 'PENDING_PAYMENT',
      paymentMethod: 'CARD_TO_CARD',
      paymentReference,
      paymentExpiredAt,
    };

    if (isRetry) {
      // The old receipt belonged to the rejected transfer.
      updateData.receiptUrl = null;
      updateData.receiptReference = null;
    }

    if (isSimulation) {
      updateData.paidAt = new Date();
    } else {
      updateData.merchantCardPan = selectedCard?.pan || undefined;
      updateData.merchantBankName = merchantBankName || undefined;
    }

    const updated = await prisma.order.update({
      where: { orderNumber },
      data: updateData,
      include: { items: true },
    });

    if (isSimulation) {
      const notification = buildOrderStatusNotification(order, 'PAID');
      if (notification) await prisma.notification.create({ data: notification });
    }

    return NextResponse.json({
      order: updated,
      payment: {
        method: 'CARD_TO_CARD',
        status: isSimulation ? 'PAID' : 'PENDING_PAYMENT',
        simulated: isSimulation,
        bankName: paymentResult.bankName ?? undefined,
        merchantBankName: merchantBankName ?? undefined,
        amountToman: updated.totalAmount,
        paymentReference,
        paymentExpiredAt,
        merchantCardPan: maskedPan,
        ...(isSimulation
          ? {}
          : {
              instruction: `مبلغ ذکر شده رو به شماره کارت ${merchantBankName ?? 'بانک تجارت'} واریز کن و فیش پرداخت رو آپلود کن.`,
            }),
      },
    });
  } catch (error) {
    console.error('Card-to-card payment failed:', error);
    return NextResponse.json({ error: 'پرداختت تکمیل نشد. شماره کارتت رو چک کن و دوباره تلاش کن.' }, { status: 500 });
  }
}
