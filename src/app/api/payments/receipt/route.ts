import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { normalizeOrderStatus } from '@/lib/admin/order-status';
import { receiptImageIdFromUrl } from '@/lib/receipts/image';

export const dynamic = 'force-dynamic';

const receiptUploadSchema = z.object({
  orderNumber: z.string().min(1, 'شماره سفارش رو وارد کن.'),
  receiptUrl: z
    .string()
    .trim()
    .min(1, 'عکس فیش پرداخت رو انتخاب یا بگیر.')
    .max(600, 'لینک فیش خیلی طولانی است.')
    .refine(
      (value) => /^https?:\/\/[^\s]+\.[^\s]+$/i.test(value) || receiptImageIdFromUrl(value) !== null,
      { message: 'عکس فیش پرداخت رو دوباره انتخاب یا بگیر.' }
    ),
  receiptReference: z.string().min(1, 'شماره پیگیری بانکی رو وارد کن.'),
});

/**
 * Upload a proof-of-transfer receipt for a card-to-card order.
 *
 * The customer provides:
 *  - receiptUrl: the receipt photo uploaded from the payment page (the photo
 *    is kept with the order) or a link to an image they host elsewhere
 *  - receiptReference: the bank's reference / tracking number on the receipt
 *
 * The order moves to a state awaiting admin verification.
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

    const status = normalizeOrderStatus(order.status);

    if (status === 'PAID' || status === 'PROCESSING' || status === 'SHIPPED' || status === 'DELIVERED') {
      return NextResponse.json(
        { error: 'پرداخت این سفارش قبلاً تایید شد.' },
        { status: 409 }
      );
    }

    if (status === 'CANCELLED' || status === 'REFUNDED') {
      return NextResponse.json(
        { error: 'این سفارش لغو شده و دیگر قابل پرداخت نیست.' },
        { status: 409 }
      );
    }

    if (status === 'PAYMENT_FAILED') {
      return NextResponse.json(
        { error: 'پرداخت این سفارش قبلاً تأیید نشد؛ یک بار دیگر شماره کارتت را ثبت کن.' },
        { status: 409 }
      );
    }

    if (status !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: 'این سفارش در حال حاضر در مرحله پرداخت نیست.' },
        { status: 409 }
      );
    }

    // A photo stored for this order must belong to it, never to another order.
    const receiptImageId = receiptImageIdFromUrl(receiptUrl);
    if (receiptImageId) {
      const image = await prisma.receiptImage.findUnique({
        where: { id: receiptImageId },
        select: { orderNumber: true },
      });
      if (!image || image.orderNumber !== order.orderNumber) {
        return NextResponse.json(
          { error: 'عکس فیش پیدا نشد یا متعلق به این سفارش نیست. یک بار دیگر عکس را آپلود کن.' },
          { status: 400 }
        );
      }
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
