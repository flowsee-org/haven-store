import { randomBytes } from 'node:crypto';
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
    return NextResponse.json({ error: 'بدنه درخواست JSON معتبر نیست.' }, { status: 400 });
  }

  const parsed = orderPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات سفارش نامعتبر است.' },
      { status: 400 }
    );
  }

  const { customerName, customerPhone, address, postalCode } = parsed.data;
  const items = mergeOrderItems(parsed.data.items);
  const orderNumber = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString('hex').toUpperCase()}`;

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
          throw new OrderValidationError('تنوع محصول انتخاب‌شده موجود یا فعال نیست.');
        }

        const unitPrice = variant.product.basePrice + variant.priceDiff;
        if (unitPrice <= 0) {
          throw new OrderValidationError('قیمت محصول نامعتبر است.');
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
            `موجودی محصول «${variant.product.title}» (${variant.colorName} - سایز ${variant.size}) کافی نیست.`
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
      to: customerPhone, // Using phone as fallback; ideally collect email at checkout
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
      { error: 'خطا در ثبت سفارش. لطفاً دوباره تلاش کنید.' },
      { status: 500 }
    );
  }
}
