import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { calculateCouponDiscountToman } from '@/lib/discounts';
import { resolveDiscount } from '@/lib/discounts-server';
import { discountValidationSchema, mergeOrderItems } from '@/lib/validation/order';
import { isDatabaseConfigured } from '@/lib/catalog';
import { resolvePreviewLine } from '@/lib/preview-catalog';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'درخواست معتبر نیست.' }, { status: 400 });
  }

  const parsed = discountValidationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'کد تخفیف یا اقلام سبد را بررسی کن.' },
      { status: 400 }
    );
  }

  const lookup = await resolveDiscount(parsed.data.code);
  if (!lookup.ok) {
    return NextResponse.json({ error: lookup.error }, { status: 400 });
  }
  const discount = lookup.discount;

  try {
    const items = mergeOrderItems(parsed.data.items);
    let subtotalToman = 0;

    // Preview mode: price the cart from the bundled catalog when no database is set.
    if (!isDatabaseConfigured()) {
      for (const item of items) {
        const line = resolvePreviewLine(item.variantId);
        if (!line) {
          return NextResponse.json({ error: 'یکی از کالاهای سبد دیگر در دسترس نیست.' }, { status: 400 });
        }
        subtotalToman += line.unitPrice * item.quantity;
      }
    } else {
      const variants = await prisma.productVariant.findMany({
        where: { id: { in: items.map((item) => item.variantId) } },
        include: { product: true },
      });
      const byId = new Map(variants.map((variant) => [variant.id, variant]));

      for (const item of items) {
        const variant = byId.get(item.variantId);
        if (!variant || !variant.product.isActive || variant.product.basePrice + variant.priceDiff <= 0) {
          return NextResponse.json({ error: 'یکی از کالاهای سبد دیگر در دسترس نیست.' }, { status: 400 });
        }
        subtotalToman += (variant.product.basePrice + variant.priceDiff) * item.quantity;
      }
    }

    return NextResponse.json({
      code: discount.code,
      percent: discount.percent,
      discountAmount: calculateCouponDiscountToman(subtotalToman, discount.percent),
    });
  } catch (error) {
    console.error('Discount validation failed:', error);
    return NextResponse.json({ error: 'بررسی کد تخفیف انجام نشد. دوباره تلاش کن.' }, { status: 500 });
  }
}
