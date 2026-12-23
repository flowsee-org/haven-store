import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { normalizeOrderStatus } from '@/lib/admin/order-status';
import {
  MAX_RECEIPT_IMAGE_BYTES,
  RECEIPT_IMAGE_URL_PREFIX,
  sniffReceiptImage,
} from '@/lib/receipts/image';

export const dynamic = 'force-dynamic';

/**
 * POST /api/payments/receipt/upload
 *
 * Receives a receipt photo chosen from the phone's gallery or camera as a
 * multipart form (`orderNumber` + `receipt` file), keeps it in the database
 * with the order and returns its `receiptUrl`. The customer then submits that
 * URL together with the bank reference number, and the admin panel opens the
 * same URL to review the photo.
 */
export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: 'برای آپلود عکس فیش باید پایگاه‌داده فعال باشد.' },
      { status: 503 }
    );
  }

  const contentLength = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_RECEIPT_IMAGE_BYTES + 256 * 1024) {
    return NextResponse.json(
      { error: 'حجم عکس فیش باید حداکثر ۳ مگابایت باشد.' },
      { status: 413 }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'درخواست آپلود کامل نبود. دوباره تلاش کن.' }, { status: 400 });
  }

  const orderNumber = String(form.get('orderNumber') ?? '').trim();
  if (!orderNumber) {
    return NextResponse.json({ error: 'شماره سفارش رو وارد کن.' }, { status: 400 });
  }

  const file = form.get('receipt');
  if (!file || typeof file === 'string') {
    return NextResponse.json({ error: 'عکس فیش را انتخاب یا بگیر.' }, { status: 400 });
  }
  if (file.size <= 0) {
    return NextResponse.json(
      { error: 'فایل عکس خالی است. یک عکس دیگر انتخاب کن.' },
      { status: 400 }
    );
  }
  if (file.size > MAX_RECEIPT_IMAGE_BYTES) {
    return NextResponse.json(
      { error: 'حجم عکس فیش باید حداکثر ۳ مگابایت باشد.' },
      { status: 413 }
    );
  }

  try {
    const order = await prisma.order.findUnique({
      where: { orderNumber },
      select: { orderNumber: true, status: true, paymentMethod: true },
    });

    if (!order) {
      return NextResponse.json(
        { error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' },
        { status: 404 }
      );
    }

    if (order.paymentMethod !== 'CARD_TO_CARD') {
      return NextResponse.json(
        { error: 'این سفارش با کارت به کارت پرداخت نشده. وضعیت سفارشت رو چک کن.' },
        { status: 409 }
      );
    }

    if (normalizeOrderStatus(order.status) !== 'PENDING_PAYMENT') {
      return NextResponse.json(
        { error: 'برای آپلود عکس فیش، سفارش باید در مرحله پرداخت باشد. اول شماره کارتت را ثبت کن.' },
        { status: 409 }
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength <= 0) {
      return NextResponse.json(
        { error: 'فایل عکس خالی است. یک عکس دیگر انتخاب کن.' },
        { status: 400 }
      );
    }
    if (bytes.byteLength > MAX_RECEIPT_IMAGE_BYTES) {
      return NextResponse.json(
        { error: 'حجم عکس فیش باید حداکثر ۳ مگابایت باشد.' },
        { status: 413 }
      );
    }

    const mimeType = sniffReceiptImage(bytes);
    if (!mimeType) {
      return NextResponse.json(
        { error: 'فایل باید عکس باشد (JPG، PNG یا WebP).' },
        { status: 415 }
      );
    }

    const image = await prisma.receiptImage.create({
      // Prisma stores `Bytes` as a Node Buffer in Postgres.
      data: { orderNumber, mimeType, size: bytes.byteLength, data: Buffer.from(bytes) },
      select: { id: true, mimeType: true, size: true },
    });

    return NextResponse.json(
      {
        ok: true,
        receiptUrl: `${RECEIPT_IMAGE_URL_PREFIX}${image.id}`,
        image: { id: image.id, mimeType: image.mimeType, size: image.size },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Receipt image upload failed:', error);
    return NextResponse.json({ error: 'آپلود عکس فیش انجام نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
