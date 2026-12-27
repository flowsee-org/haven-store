import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { products as fallbackProducts } from '@/lib/mock-products';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import { normalizeIranianMobile } from '@/lib/iranian/phone-number';
import { stockAlertRequestSchema } from '@/lib/validation/stock-alert';
import { serializeStockAlert } from '@/lib/admin/stock-alerts';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

/**
 * POST /api/stock-alerts
 *
 * Registers a "notify me when this size is back" request. Signed-in customers
 * can omit the phone to use their account number; guests enter a contact phone.
 * In preview mode (no database) the response carries `preview: true` and the
 * browser keeps the request locally for the admin panel to manage.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'درخواست معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const parsed = stockAlertRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات درخواست معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const sessionPhone =
    (await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value))?.phone ?? null;
  const rawPhone = parsed.data.phone?.trim() || sessionPhone;
  if (!rawPhone) {
    return NextResponse.json(
      { error: 'برای خبردار شدن، شماره موبایلت را وارد کن.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const mobile = normalizeIranianMobile(rawPhone);
  if (!mobile) {
    return NextResponse.json(
      { error: 'شماره موبایل معتبر نیست؛ مثل 09121234567.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const { productSlug, size } = parsed.data;
  const colorName = parsed.data.colorName?.trim() || null;

  if (!isDatabaseConfigured()) {
    const product = fallbackProducts.find((item) => item.slug === productSlug);
    if (!product) {
      return NextResponse.json(
        { error: 'این محصول در فروشگاه پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }
    const hasSize = (product.variants ?? []).some((variant) => variant.size === size);
    if (!hasSize) {
      return NextResponse.json(
        { error: 'این سایز برای محصول تعریف نشده است.' },
        { status: 400, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        preview: true,
        alert: {
          id: `preview-${product.slug}-${size}-${mobile.national}`,
          productId: product.slug,
          productSlug: product.slug,
          productTitle: product.name,
          size,
          colorName,
          phone: mobile.national,
          accountPhone: sessionPhone,
          notified: false,
          notifiedAt: null,
          createdAt: new Date().toISOString(),
        },
      },
      { status: 201, headers: NO_STORE }
    );
  }

  try {
    const product = await prisma.product.findUnique({
      where: { slug: productSlug },
      select: {
        id: true,
        slug: true,
        title: true,
        variants: { select: { size: true } },
      },
    });
    if (!product) {
      return NextResponse.json(
        { error: 'این محصول در فروشگاه پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }
    if (!product.variants.some((variant) => variant.size === size)) {
      return NextResponse.json(
        { error: 'این سایز برای محصول تعریف نشده است.' },
        { status: 400, headers: NO_STORE }
      );
    }

    const alert = await prisma.stockAlert.upsert({
      where: {
        productId_size_phone: {
          productId: product.id,
          size,
          phone: mobile.national,
        },
      },
      create: {
        productId: product.id,
        size,
        colorName,
        phone: mobile.national,
        accountPhone: sessionPhone,
      },
      update: {
        colorName,
        notifiedAt: null,
        ...(sessionPhone ? { accountPhone: sessionPhone } : {}),
      },
      include: { product: { select: { slug: true, title: true } } },
    });

    return NextResponse.json(
      { alert: serializeStockAlert(alert) },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    console.error('Stock alert POST failed:', error);
    return NextResponse.json(
      { error: 'ثبت درخواست انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
