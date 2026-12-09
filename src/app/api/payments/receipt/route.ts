import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const receiptUploadSchema = z.object({
  orderNumber: z.string().min(1, 'شماره سفارش رو وارد کن.'),
  receiptUrl: z.string().url('لینک فیش پرداخت رو چک کن.'),
  receiptReference: z.string().min(1, 'شماره پیگیری بانکی رو وارد کن.'),
});

/**
 * Upload a proof-of-transfer receipt for a card-to-card order.
 *
 * The customer provides:
 *  - receiptUrl: link to the uploaded receipt image (e.g. from their own
 *    image host or cloud storage)
 *  - receiptReference: the bank's reference / tracking number on the receipt
 *
 * The order moves to a state awaiting admin verification. The receipt is
 * not stored on our servers — only the URL and reference are recorded.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'درخواستت کامل نبود. دوباره تلاش کن.' }, { status: 400 });
  }

  const parsed = receiptUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعاتی رو که وارد کردی چک کن و دوباره تلاش کن.' },
      { status: 422 }
    );
  }

  const { orderNumber, receiptUrl, receiptReference } = parsed.data;

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' }, { status: 404 });
    }

    if (order.paymentMethod !== 'CARD_TO_CARD') {
      return NextResponse.json(
        { error: 'این سفارش با کارت به کارت پرداخت نشده. وضعیت سفارشت رو چک کن.' },
        { status: 409 }
      );
    }

    if (order.status === 'PAID' || order.status === 'PROCESSING') {
      return NextResponse.json(
        { error: 'پرداخت این سفارش قبلاً تایید شد.' },
        { status: 409 }
      );
    }

    const updated = await prisma.order.update({
      where: { orderNumber },
      data: {
        receiptUrl,
        receiptReference,
        status: 'PENDING_PAYMENT',
      },
      select: {
        orderNumber: true,
        status: true,
        receiptUrl: true,
        receiptReference: true,
        totalAmount: true,
        paymentExpiredAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      order: updated,
      message: 'فیش پرداخت با موفقیت آپلود شد. پس از بررسی توسط تیم هاون، سفارش تایید می‌شود.',
    });
  } catch (error) {
    console.error('Receipt upload failed:', error);
    return NextResponse.json({ error: 'فیش پرداختت آپلود نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
