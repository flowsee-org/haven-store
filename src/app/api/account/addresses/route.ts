import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { addressInputSchema } from '@/lib/validation/addresses';
import {
  NO_STORE,
  listAccountAddresses,
  signedInAccountPhone,
  toAddressDto,
} from '@/lib/account-addresses';

export const dynamic = 'force-dynamic';

/**
 * GET /api/account/addresses
 *
 * Delivery addresses saved for the signed-in account, keyed by the customer's
 * phone number in the Address table so they follow the account across devices.
 *
 * In preview mode (no database) the browser's local list remains the source of
 * truth, so an empty list flagged with `preview: true` is returned.
 */
export async function GET(req: NextRequest) {
  const phone = await signedInAccountPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای دیدن آدرس‌ها وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ addresses: [], preview: true }, { headers: NO_STORE });
  }

  try {
    return NextResponse.json({ addresses: await listAccountAddresses(phone) }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account addresses GET failed:', error);
    return NextResponse.json(
      { error: 'دریافت آدرس‌ها انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/**
 * POST /api/account/addresses
 *
 * Saves a new delivery address for the signed-in account. The first address
 * (or one sent with `isDefault: true`) becomes the account's default.
 */
export async function POST(req: NextRequest) {
  const phone = await signedInAccountPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای ذخیره آدرس وارد حساب شو.' },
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

  const parsed = addressInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'اطلاعات آدرس معتبر نیست.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ addresses: [], preview: true }, { headers: NO_STORE });
  }

  try {
    const data = parsed.data;
    const created = await prisma.$transaction(async (tx) => {
      const existing = await tx.address.findMany({
        where: { accountPhone: phone },
        select: { isDefault: true },
      });
      const shouldDefault =
        data.isDefault === true || existing.length === 0 || !existing.some((item) => item.isDefault);

      if (shouldDefault) {
        await tx.address.updateMany({
          where: { accountPhone: phone, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          accountPhone: phone,
          title: data.title,
          recipientName: data.recipientName,
          recipientPhone: data.recipientPhone,
          city: data.city,
          postalCode: data.postalCode || null,
          addressLine: data.addressLine,
          isDefault: shouldDefault,
        },
      });
    });

    const addresses = await listAccountAddresses(phone);
    return NextResponse.json(
      { address: toAddressDto(created), addresses },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    console.error('Account addresses POST failed:', error);
    return NextResponse.json(
      { error: 'ذخیره آدرس انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
