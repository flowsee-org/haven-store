import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';

export const dynamic = 'force-dynamic';

const receiptUploadSchema = z.object({
  orderNumber: z.string().min(1, 'شماره سفارش الزامی است.'),
  receiptUrl: z.string().url('لینک فیش معتبر نیست.'),
  receiptReference: z.string().min(1, 'شماره پیگیری مرجع از بانک الزامی است.'),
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
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = receiptUploadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات فیش نامعتبر است.' },
      { status: 422 }
    );
  }

  const { orderNumber, receiptUrl, receiptReference } = parsed.data;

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

    if (order.status === 'PAID' || order.status === 'PROCESSING') {
      return NextResponse.json(
        { error: 'این سفارش قبلاً تایید شده است.' },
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
      message: 'فیش پرداخت با موفقیت آپلود شد. پس از بررسی توسط ادمین، سفارش تایید می‌شود.',
    });
  } catch (error) {
    console.error('Receipt upload failed:', error);
    return NextResponse.json({ error: 'خطا در آپلود فیش پرداخت.' }, { status: 500 });
  }
}
