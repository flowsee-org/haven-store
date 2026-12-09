import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

/**
 * GET /api/payment/track/[orderNumber]
 *
 * Public payment tracking endpoint. Customers can check their order payment
 * status without logging in. Returns order status, payment details, and
 * whether a receipt has been uploaded.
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
      return NextResponse.json({ error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' }, { status: 404 });
    }

    const order = await prisma.order.findUnique({
      where: { orderNumber: orderNumber.trim() },
      select: {
        orderNumber: true,
        customerName: true,
        customerPhone: true,
        customerEmail: true,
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
        items: {
          select: {
            title: true,
            colorName: true,
            size: true,
            quantity: true,
            unitPrice: true,
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'سفارشی با این شماره پیدا نکردیم. شماره سفارش رو چک کن.' }, { status: 404 });
    }

    const isPaid = order.status === 'PAID';
    const isExpired =
      order.paymentExpiredAt && new Date(order.paymentExpiredAt) < new Date() && !isPaid;

    return NextResponse.json({
      order: {
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail,
        totalAmount: order.totalAmount,
        status: order.status,
        isPaid,
        isExpired,
        paymentMethod: order.paymentMethod,
        paymentReference: order.paymentReference,
        merchantCardPan: order.merchantCardPan,
        merchantBankName: order.merchantBankName,
        receiptUrl: order.receiptUrl,
        receiptReference: order.receiptReference,
        paymentExpiredAt: order.paymentExpiredAt,
        paidAt: order.paidAt,
        paymentVerifiedAt: order.paymentVerifiedAt,
        createdAt: order.createdAt,
        items: order.items,
      },
    });
  } catch (error) {
    console.error('Payment tracking failed:', error);
    return NextResponse.json({ error: 'نتوانستیم وضعیت پرداختت رو بگیریم. دوباره تلاش کن.' }, { status: 500 });
  }
}
