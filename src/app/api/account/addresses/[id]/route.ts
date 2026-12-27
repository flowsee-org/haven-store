import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import { addressUpdateSchema } from '@/lib/validation/addresses';
import {
  NO_STORE,
  listAccountAddresses,
  signedInAccountPhone,
  toAddressDto,
} from '@/lib/account-addresses';

export const dynamic = 'force-dynamic';

/**
 * PATCH /api/account/addresses/[id]
 *
 * Updates one saved address of the signed-in account, or marks it as the
 * default address when sent `{ isDefault: true }`.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const phone = await signedInAccountPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای ویرایش آدرس وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'شناسه آدرس نامعتبر است.' },
      { status: 400, headers: NO_STORE }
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

  const parsed = addressUpdateSchema.safeParse(body);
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
    const existing = await prisma.address.findFirst({
      where: { id, accountPhone: phone },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: 'این آدرس در حساب تو پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }

    const { isDefault, title, recipientName, recipientPhone, city, postalCode, addressLine } = parsed.data;
    const data: Prisma.AddressUpdateInput = {};
    if (title !== undefined) data.title = title;
    if (recipientName !== undefined) data.recipientName = recipientName;
    if (recipientPhone !== undefined) data.recipientPhone = recipientPhone;
    if (city !== undefined) data.city = city;
    if (postalCode !== undefined) data.postalCode = postalCode || null;
    if (addressLine !== undefined) data.addressLine = addressLine;
    if (isDefault !== undefined) data.isDefault = isDefault;

    const updated = await prisma.$transaction(async (tx) => {
      if (isDefault === true) {
        await tx.address.updateMany({
          where: { accountPhone: phone, id: { not: id } },
          data: { isDefault: false },
        });
      }
      return tx.address.update({ where: { id }, data });
    });

    const addresses = await listAccountAddresses(phone);
    return NextResponse.json(
      { address: toAddressDto(updated), addresses },
      { headers: NO_STORE }
    );
  } catch (error) {
    console.error('Account addresses PATCH failed:', error);
    return NextResponse.json(
      { error: 'ویرایش آدرس انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}

/**
 * DELETE /api/account/addresses/[id]
 *
 * Removes one saved address of the signed-in account. If it was the default,
 * the newest remaining address takes over as default.
 */
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const phone = await signedInAccountPhone(req);
  if (!phone) {
    return NextResponse.json(
      { error: 'برای حذف آدرس وارد حساب شو.' },
      { status: 401, headers: NO_STORE }
    );
  }

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: 'شناسه آدرس نامعتبر است.' },
      { status: 400, headers: NO_STORE }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ addresses: [], preview: true }, { headers: NO_STORE });
  }

  try {
    const existing = await prisma.address.findFirst({
      where: { id, accountPhone: phone },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json(
        { error: 'این آدرس در حساب تو پیدا نشد.' },
        { status: 404, headers: NO_STORE }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id: existing.id } });
      const remaining = await tx.address.findMany({
        where: { accountPhone: phone },
        orderBy: { createdAt: 'desc' },
        select: { id: true, isDefault: true },
      });
      if (remaining.length > 0 && !remaining.some((item) => item.isDefault)) {
        await tx.address.update({
          where: { id: remaining[0].id },
          data: { isDefault: true },
        });
      }
    });

    return NextResponse.json({ addresses: await listAccountAddresses(phone) }, { headers: NO_STORE });
  } catch (error) {
    console.error('Account addresses DELETE failed:', error);
    return NextResponse.json(
      { error: 'حذف آدرس انجام نشد. دوباره تلاش کن.' },
      { status: 500, headers: NO_STORE }
    );
  }
}
