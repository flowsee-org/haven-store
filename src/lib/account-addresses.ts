import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';

export const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

export interface AddressRow {
  id: string;
  title: string;
  recipientName: string;
  recipientPhone: string;
  city: string;
  postalCode: string | null;
  addressLine: string;
  isDefault: boolean;
}

/** Phone of the signed-in customer, or null when the session cookie is missing/invalid. */
export async function signedInAccountPhone(req: NextRequest): Promise<string | null> {
  const claims = await verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  return claims?.phone ?? null;
}

export function toAddressDto(row: AddressRow) {
  return {
    id: row.id,
    title: row.title,
    recipientName: row.recipientName,
    recipientPhone: row.recipientPhone,
    city: row.city,
    postalCode: row.postalCode ?? '',
    addressLine: row.addressLine,
    isDefault: row.isDefault,
  };
}

export async function listAccountAddresses(phone: string) {
  const rows = await prisma.address.findMany({
    where: { accountPhone: phone },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map(toAddressDto);
}
