import { randomBytesHex } from '@/lib/crypto';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { mergeOrderItems, orderPayloadSchema } from '@/lib/validation/order';
import { calculateOrderFinancials } from '@/lib/iranian/currency';
import { sendEmail, orderConfirmationEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

class OrderValidationError extends Error {}
class OrderConflictError extends Error {}

const DEFAULT_SHIPPING_FEE_TOMAN = Number(process.env.DEFAULT_SHIPPING_FEE_TOMAN ?? 50000);

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'درخواستت کامل نبود. دوباره تلاش کن.' }, { status: 400 });
  }

  const parsed = orderPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      {
        error: issue?.message ?? 'اطلاعاتی رو که وارد کردی چک کن و دوباره تلاش کن.',
        field: typeof issue?.path[0] === 'string' ? issue.path[0] : undefined,
      },
      { status: 400 }
    );
  }

  const { customerName, customerEmail, customerPhone, address, postalCode } = parsed.data;
  const items = mergeOrderItems(parsed.data.items);
  const orderNumber = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytesHex(2)}`;

  try {
    let financials: { finalPayableToman: bigint } = { finalPayableToman: 0n };
    let verifiedItems: Array<{
      productId: string;
      title: string;
      colorName: string;
      size: string;
      quantity: number;
      unitPrice: number;
    }> = [];

    const createdOrder = await prisma.$transaction(async (tx) => {
      let totalAmount = 0;
      verifiedItems = [];

      for (const item of items) {
        const variant = await tx.productVariant.findUnique({
          where: { id: item.variantId },
          include: { product: true },
        });

        if (!variant || !variant.product.isActive) {
          console.error('Order rejected: variant missing or inactive', item.variantId);
          throw new OrderValidationError('این محصول دیگه در دسترس نیست. اون رو از سبد خریدت حذف کن و دوباره سفارش بده.');
        }

        const unitPrice = variant.product.basePrice + variant.priceDiff;
        if (unitPrice <= 0) {
          console.error('Order rejected: invalid product price', item.variantId);
          throw new OrderValidationError('نتوانستیم سفارشت رو ثبت کنیم. دوباره تلاش کن؛ اگر ادامه پیدا کرد با ما تماس بگیر.');
        }

        const updated = await tx.productVariant.updateMany({
          where: {
            id: variant.id,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new OrderConflictError(
            `موجودی «${variant.product.title}» (${variant.colorName} - سایز ${variant.size}) کافی نیست. تعداد کمتری انتخاب کن و دوباره تلاش کن.`
          );
        }

        totalAmount += unitPrice * item.quantity;
        verifiedItems.push({
          productId: variant.productId,
          title: variant.product.title,
          colorName: variant.colorName,
          size: variant.size,
          quantity: item.quantity,
          unitPrice,
        });
      }

      financials = calculateOrderFinancials(
        verifiedItems.map((item) => ({
          unitPriceToman: item.unitPrice,
          quantity: item.quantity,
        })),
        BigInt(0),
        BigInt(DEFAULT_SHIPPING_FEE_TOMAN)
      );

      return tx.order.create({
        data: {
          orderNumber,
          customerName,
          customerEmail,
          customerPhone,
          address,
          postalCode,
          totalAmount: Number(financials.finalPayableToman),
          status: 'PENDING_PAYMENT',
          items: { create: verifiedItems },
        },
        include: { items: true },
      });
    });

    // Send order confirmation email (non-blocking, dev mode logs to console)
    void sendEmail({
      ...orderConfirmationEmail({
        orderNumber,
        customerName,
        totalAmount: Number(financials.finalPayableToman),
        items: verifiedItems.map((item) => ({
          title: item.title,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
      }),
      to: customerEmail || customerPhone,
    }).catch((error) => {
      console.error('Order confirmation email failed:', error);
    });

    return NextResponse.json({ order: createdOrder }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof OrderConflictError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Order creation failed:', error);
    return NextResponse.json(
      { error: 'نتوانستیم سفارشت رو ثبت کنیم. دوباره تلاش کن؛ اگر ادامه پیدا کرد با ما تماس بگیر.' },
      { status: 500 }
    );
  }
}
