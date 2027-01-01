import { randomBytesHex } from '@/lib/crypto';
import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { mergeOrderItems, orderPayloadSchema } from '@/lib/validation/order';
import { calculateOrderFinancials } from '@/lib/iranian/currency';
import { calculateCouponDiscountToman } from '@/lib/discounts';
import { claimDiscount, resolveDiscount } from '@/lib/discounts-server';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import { sendEmail, orderConfirmationEmail } from '@/lib/email';
import { isDatabaseConfigured } from '@/lib/catalog';
import { resolvePreviewLine } from '@/lib/preview-catalog';

export const dynamic = 'force-dynamic';

class OrderValidationError extends Error {}
class OrderConflictError extends Error {}

function envToman(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : fallback;
}

const DEFAULT_SHIPPING_FEE_TOMAN = envToman(process.env.DEFAULT_SHIPPING_FEE_TOMAN, 50000);
const FREE_SHIPPING_THRESHOLD_TOMAN = envToman(process.env.FREE_SHIPPING_THRESHOLD_TOMAN, 0);

/** Free shipping above the configured basket total, otherwise the flat fee. */
function resolveShippingFeeToman(itemSubtotal: number): number {
  if (FREE_SHIPPING_THRESHOLD_TOMAN > 0 && itemSubtotal >= FREE_SHIPPING_THRESHOLD_TOMAN) return 0;
  return DEFAULT_SHIPPING_FEE_TOMAN;
}

/** Stock and prices changed, so cached storefront pages must render the new numbers. */
function refreshStorefrontPages(slugs: string[]) {
  try {
    revalidatePath('/');
    revalidatePath('/products');
    for (const slug of slugs) revalidatePath(`/products/${slug}`);
  } catch (error) {
    console.error('Storefront revalidation failed:', error);
  }
}

export async function POST(req: NextRequest) {
  const session = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    return NextResponse.json({ error: 'برای ثبت سفارش وارد حساب کاربری شو.' }, { status: 401 });
  }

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

  const { customerName, customerEmail, customerPhone, address, postalCode, deliverySlot, discountCode } = parsed.data;
  let discount: { id: string | null; code: string; percent: number } | null = null;
  if (discountCode) {
    const lookup = await resolveDiscount(discountCode);
    if (!lookup.ok) {
      return NextResponse.json({ error: lookup.error }, { status: 400 });
    }
    discount = lookup.discount;
  }
  const items = mergeOrderItems(parsed.data.items);
  const orderNumber = `HVN-${Date.now().toString(36).toUpperCase()}-${randomBytesHex(2)}`;

  // Never create a success-shaped local order in production: without a database,
  // it cannot be persisted and the shopper would be sent into a payment flow
  // that cannot complete. The browser-local order path is only for previews/dev.
  if (!isDatabaseConfigured() && process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'ثبت سفارش فعلاً در دسترس نیست. فروشگاه هنوز به پایگاه‌داده سفارش‌ها متصل نشده؛ کمی بعد دوباره تلاش کن یا با پشتیبانی تماس بگیر.' },
      { status: 503 }
    );
  }

  // Preview mode: the deployment has no database, so the order is priced from
  // the bundled catalog and returned to the browser, which keeps it locally
  // until payment. This keeps the preview checkout usable end to end.
  if (!isDatabaseConfigured()) {
    const verifiedItems: Array<{
      productId: string;
      variantId: string;
      title: string;
      colorName: string;
      size: string;
      quantity: number;
      unitPrice: number;
    }> = [];
    for (const item of items) {
      const line = resolvePreviewLine(item.variantId);
      if (!line) {
        return NextResponse.json(
          { error: 'این محصول دیگه در دسترس نیست. اون رو از سبد خریدت حذف کن و دوباره سفارش بده.' },
          { status: 400 }
        );
      }
      if (line.stock < item.quantity) {
        return NextResponse.json(
          { error: `موجودی «${line.title}» (${line.colorName} - سایز ${line.size}) کافی نیست. تعداد کمتری انتخاب کن و دوباره تلاش کن.` },
          { status: 409 }
        );
      }
      verifiedItems.push({
        productId: line.productSlug,
        variantId: item.variantId,
        title: line.title,
        colorName: line.colorName,
        size: line.size,
        quantity: item.quantity,
        unitPrice: line.unitPrice,
      });
    }

    const itemSubtotal = verifiedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const couponDiscount = discount
      ? calculateCouponDiscountToman(itemSubtotal, discount.percent)
      : 0;
    const previewFinancials = calculateOrderFinancials(
      verifiedItems.map((item) => ({ unitPriceToman: item.unitPrice, quantity: item.quantity })),
      BigInt(couponDiscount),
      BigInt(resolveShippingFeeToman(itemSubtotal))
    );
    const createdAt = new Date().toISOString();

    return NextResponse.json(
      {
        preview: true,
        order: {
          orderNumber,
          customerName,
          customerPhone,
          address,
          postalCode,
          deliverySlot,
          discountCode: discount?.code ?? null,
          discountAmount: Number(previewFinancials.couponDiscountToman),
          totalAmount: Number(previewFinancials.finalPayableToman),
          status: 'PENDING_PAYMENT',
          createdAt,
          items: verifiedItems.map((item) => ({
            title: item.title,
            colorName: item.colorName,
            size: item.size,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
        },
      },
      { status: 201 }
    );
  }

  try {
    let financials: ReturnType<typeof calculateOrderFinancials> = calculateOrderFinancials([], 0n, 0n);
    let verifiedItems: Array<{
      productId: string;
      variantId: string;
      title: string;
      colorName: string;
      size: string;
      quantity: number;
      unitPrice: number;
    }> = [];
    const reservedSlugs: string[] = [];

    const createdOrder = await prisma.$transaction(async (tx) => {
      verifiedItems = [];
      reservedSlugs.length = 0;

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

        verifiedItems.push({
          productId: variant.productId,
          variantId: variant.id,
          title: variant.product.title,
          colorName: variant.colorName,
          size: variant.size,
          quantity: item.quantity,
          unitPrice,
        });
        reservedSlugs.push(variant.product.slug);
      }

      // Claim one use of a database discount code atomically with the order.
      if (discount) {
        const claimed = await claimDiscount(tx, discount);
        if (!claimed) {
          throw new OrderValidationError('کد تخفیف دیگر در دسترس نیست. یک بار دیگر تلاش کن.');
        }
      }

      const itemSubtotal = verifiedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
      const couponDiscount = discount
        ? calculateCouponDiscountToman(itemSubtotal, discount.percent)
        : 0;
      financials = calculateOrderFinancials(
        verifiedItems.map((item) => ({
          unitPriceToman: item.unitPrice,
          quantity: item.quantity,
        })),
        BigInt(couponDiscount),
        BigInt(resolveShippingFeeToman(itemSubtotal))
      );

      return tx.order.create({
        data: {
          orderNumber,
          customerName,
          customerEmail,
          customerPhone,
          accountPhone: session.phone,
          address,
          postalCode,
          deliverySlot,
          discountCode: discount?.code ?? null,
          discountAmount: Number(financials.couponDiscountToman),
          totalAmount: Number(financials.finalPayableToman),
          status: 'PENDING_PAYMENT',
          items: { create: verifiedItems },
        },
        include: { items: true },
      });
    });

    // Stock was just reserved: drop the cached product pages so shoppers see it.
    if (reservedSlugs.length > 0) refreshStorefrontPages(Array.from(new Set(reservedSlugs)));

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
