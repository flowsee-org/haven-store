import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';
import { favoriteMergeSchema, favoriteToggleSchema } from '@/lib/validation/favorites';

export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

async function signedInPhone(req: NextRequest): Promise<string | null> {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  return claims?.phone ?? null;
}

async function savedSlugs(phone: string): Promise<string[]> {
  const rows = await prisma.favorite.findMany({
    where: { accountPhone: phone },
    orderBy: { createdAt: 'desc' },
    select: { product: { select: { slug: true } } },
  });
  return Array.from(new Set(rows.map((row) => row.product.slug)));
}

/**
 * GET /api/account/favorites
 *
 * Saved product slugs for the signed-in account. They are stored in Favorite
 * against the customer's phone number, so they follow the account across
 * devices and survive signing out.
 *
 * In preview mode (no database) the browser's local list remains the source
 * of truth, so an empty list flagged with `preview: true` is returned.
 */
export async function GET(req: NextRequest) {
  const phone = await signedInPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای دیدن علاقه‌مندی‌ها وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ favorites: [], preview: true }, { headers: NO_STORE });
  }

  try {
    return NextResponse.json({ favorites: await savedSlugs(phone) }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account favorites GET failed:', error);
    return NextResponse.json(
      { error: 'دریافت علاقه‌مندی‌ها انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/**
 * POST /api/account/favorites
 *
 * Body:
 * - `{ slug, saved }` adds or removes one product for the signed-in phone.
 * - `{ slugs }` imports several saved products at once without removing any
 *   that are already on the account (used when guest favorites meet an account).
 */
export async function POST(req: NextRequest) {
  const phone = await signedInPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای ذخیره علاقه‌مندی‌ها وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: 'درخواست معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const merge = favoriteMergeSchema.safeParse(body);
  if (merge.success) {
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ favorites: [], preview: true }, { headers: NO_STORE });
    }
    try {
      const slugs = Array.from(new Set(merge.data.slugs));
      if (slugs.length > 0) {
        const products = await prisma.product.findMany({
          where: { slug: { in: slugs } },
          select: { id: true },
        });
        if (products.length > 0) {
          await prisma.favorite.createMany({
            data: products.map((product) => ({ accountPhone: phone, productId: product.id })),
            skipDuplicates: true,
          });
        }
      }
      return NextResponse.json({ favorites: await savedSlugs(phone) }, { headers: NO_STORE });
    } catch (error) {
      console.error('Account favorites merge failed:', error);
      return NextResponse.json(
        { error: 'ذخیره علاقه‌مندی‌ها انجام نشد. دوباره تلاش کن.' },
        { status: 500, headers: NO_STORE }
      );
    }
  }

  const toggle = favoriteToggleSchema.safeParse(body);
  if (!toggle.success) {
    return NextResponse.json(
      { error: toggle.error.issues[0]?.message ?? 'درخواست علاقه‌مندی معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ favorites: [], preview: true }, { headers: NO_STORE });
  }

  try {
    const { slug, saved } = toggle.data;
    const product = await prisma.product.findUnique({ where: { slug }, select: { id: true } });

    if (saved) {
      if (!product) {
        return NextResponse.json(
          { error: 'این محصول در فروشگاه پیدا نشد.' },
          { status: 404, headers: NO_STORE }
        );
      }
      await prisma.favorite.createMany({
        data: [{ accountPhone: phone, productId: product.id }],
        skipDuplicates: true,
      });
    } else if (product) {
      await prisma.favorite.deleteMany({
        where: { accountPhone: phone, productId: product.id },
      });
    }

    return NextResponse.json({ favorites: await savedSlugs(phone) }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account favorites POST failed:', error);
    return NextResponse.json(
      { error: 'ذخیره علاقه‌مندی انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
