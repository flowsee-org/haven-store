import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { formatShetabCard } from '@/lib/iranian/shetab';
import { isPaidOrderStatus, normalizeOrderStatus, orderStatusLabel } from '@/lib/admin/order-status';

export const dynamic = 'force-dynamic';

/**
 * GET /api/payment/track/[orderNumber]
 *
 * Public payment tracking endpoint. Customers can check their order payment
 * status without logging in. Returns order status, payment details, and
 * whether a receipt has been uploaded. PII (name, phone, email) is never
 * included, and the merchant card is returned masked.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderNumber: string }> }
) {
  const { orderNumber } = await context.params;

  if (!orderNumber || !orderNumber.trim()) {
    return NextResponse.json({ error: 'شماره سفارش رو وارد کن.' }, { status: 400 });
  }

  try {
    if (!isDatabaseConfigured()) {
      // Preview has no database: the order lives in the browser, so the page
      // falls back to the local orders kept there.
      return NextResponse.json({ preview: true, order: null });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim() },
      select: {
        orderNumber: true,
        totalAmount: true,
        status: true,
        paymentMethod: true,
        paymentReference: true,
        merchantCardPan: true,
        merchantBankName: true,
        receiptUrl: true,
        receiptReference: true,
        paymentExpiredAt: true,
        paidAt: true,
        paymentVerifiedAt: true,
        createdAt: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' }, { status: 404 });
    }

    const status = normalizeOrderStatus(order.status);
    const isPaid = isPaidOrderStatus(order.status);
    const isExpired =
      status === 'PENDING_PAYMENT' &&
      !order.receiptUrl &&
      !!order.paymentExpiredAt &&
      new Date(order.paymentExpiredAt) < new Date();

    return NextResponse.json({
      order: {
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        status,
        statusLabel: orderStatusLabel(order.status),
        isPaid,
        isExpired,
        paymentMethod: order.paymentMethod,
        paymentReference: order.paymentReference,
        merchantCardPan: order.merchantCardPan
          ? formatShetabCard(order.merchantCardPan, true)
          : null,
        merchantBankName: order.merchantBankName,
        receiptUrl: order.receiptUrl,
        receiptReference: order.receiptReference,
        paymentExpiredAt: order.paymentExpiredAt,
        paidAt: order.paidAt,
        paymentVerifiedAt: order.paymentVerifiedAt,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error('Payment tracking failed:', error);
    return NextResponse.json({ error: 'نتوانستیم وضعیت پرداختت رو بگیریم. دوباره تلاش کن.' }, { status: 500 });
  }
}
