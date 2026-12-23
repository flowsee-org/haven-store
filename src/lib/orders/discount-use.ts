import type { Prisma } from '@prisma/client';

/**
 * Returns one use of a discount code when an order is cancelled or refunded.
 * Only codes stored from the admin panel are counted; environment-configured
 * codes are not counted and unknown codes are ignored.
 */
export async function releaseDiscountUse(
  tx: Prisma.TransactionClient,
  code: string | null | undefined
): Promise<void> {
  const normalized = (code ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(normalized)) return;
  await tx.discountCode.updateMany({
    where: { code: normalized, usedCount: { gt: 0 } },
    data: { usedCount: { decrement: 1 } },
  });
}
