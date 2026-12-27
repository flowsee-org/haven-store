import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { mergeCartItems, normalizeCartItems } from '@/lib/cart';
import { cartPayloadSchema } from '@/lib/validation/cart';
import { NO_STORE, signedInAccountPhone } from '@/lib/account-addresses';

export const dynamic = 'force-dynamic';

function accountRequired() {
  return NextResponse.json(
    { error: 'برای دیدن و ذخیره سبد خرید وارد حساب شو.' },
    { status: 401, headers: NO_STORE }
  );
}

function previewCart() {
  return NextResponse.json({ items: [], preview: true }, { headers: NO_STORE });
}

function invalidCart(message = 'اطلاعات سبد خرید معتبر نیست.') {
  return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE });
}

/** GET /api/account/cart: return the signed-in customer's saved cart. */
export async function GET(req: NextRequest) {
  const phone = await signedInAccountPhone(req);
  if (!phone) return accountRequired();
  if (!isDatabaseConfigured()) return previewCart();

  try {
    const cart = await prisma.accountCart.findUnique({ where: { accountPhone: phone } });
    return NextResponse.json(
      { items: normalizeCartItems(cart?.items ?? []) },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Account cart GET failed:', error);
    return NextResponse.json(
      { error: 'دریافت سبد خرید انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/** POST /api/account/cart: merge guest items into the signed-in cart. */
export async function POST(req: NextRequest) {
  const phone = await signedInAccountPhone(req);
  if (!phone) return accountRequired();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidCart('بدنه درخواست JSON معتبر نیست.');
  }
  const parsed = cartPayloadSchema.safeParse(body);
  if (!parsed.success) return invalidCart(parsed.error.issues[0]?.message);
  if (!isDatabaseConfigured()) return previewCart();

  try {
    const items = await prisma.$transaction(async (tx) => {
      const existing = await tx.accountCart.findUnique({ where: { accountPhone: phone } });
      const merged = mergeCartItems(existing?.items ?? [], parsed.data.items);
      const saved = await tx.accountCart.upsert({
        where: { accountPhone: phone },
        create: { accountPhone: phone, items: merged as Prisma.InputJsonValue },
        update: { items: merged as Prisma.InputJsonValue },
      });
      return normalizeCartItems(saved.items);
    });
    return NextResponse.json({ items }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account cart merge failed:', error);
    return NextResponse.json(
      { error: 'ادغام سبد خرید انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/** PUT /api/account/cart: replace the account cart after an edit. */
export async function PUT(req: NextRequest) {
  const phone = await signedInAccountPhone(req);
  if (!phone) return accountRequired();

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return invalidCart('بدنه درخواست JSON معتبر نیست.');
  }
  const parsed = cartPayloadSchema.safeParse(body);
  if (!parsed.success) return invalidCart(parsed.error.issues[0]?.message);
  if (!isDatabaseConfigured()) return previewCart();

  try {
    const saved = await prisma.accountCart.upsert({
      where: { accountPhone: phone },
      create: { accountPhone: phone, items: parsed.data.items as Prisma.InputJsonValue },
      update: { items: parsed.data.items as Prisma.InputJsonValue },
    });
    return NextResponse.json(
      { items: normalizeCartItems(saved.items) },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Account cart PUT failed:', error);
    return NextResponse.json(
      { error: 'ذخیره سبد خرید انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
