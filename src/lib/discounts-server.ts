import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { isDatabaseConfigured } from '@/lib/catalog';
import {
  discountUnavailableReason,
  getConfiguredDiscount,
  type ResolvedDiscount,
} from '@/lib/discounts';

export type DiscountLookup =
  | { ok: true; discount: ResolvedDiscount }
  | { ok: false; error: string };

const DISCOUNT_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

/**
 * Finds a usable discount code.
 *
 * Codes saved in the admin panel (database) come first, then the ones
 * configured with CHECKOUT_DISCOUNT_CODES. Preview mode (no database) only
 * has the configured codes.
 */
export async function resolveDiscount(code: string): Promise<DiscountLookup> {
  const normalized = code.trim().toUpperCase();
  if (!DISCOUNT_CODE_PATTERN.test(normalized)) {
    return { ok: false, error: 'کد تخفیف معتبر نیست.' };
  }

  if (isDatabaseConfigured()) {
    try {
      const saved = await prisma.discountCode.findUnique({ where: { code: normalized } });
      if (saved) {
        if (!Number.isInteger(saved.percent) || saved.percent < 1 || saved.percent > 90) {
          return { ok: false, error: 'این کد تخفیف معتبر نیست.' };
        }
        const reason = discountUnavailableReason(saved);
        if (reason) return { ok: false, error: reason };
        return {
          ok: true,
          discount: { id: saved.id, code: saved.code, percent: saved.percent, source: 'database' },
        };
      }
    } catch (error) {
      console.error('Discount code lookup failed, falling back to configured codes:', error);
    }
  }

  const configured = getConfiguredDiscount(normalized);
  if (configured) {
    return {
      ok: true,
      discount: { id: null, code: configured.code, percent: configured.percent, source: 'config' },
    };
  }

  return { ok: false, error: 'این کد تخفیف معتبر نیست یا در حال حاضر فعال نیست.' };
}

/**
 * Claims one use of a database discount code inside the order transaction, so
 * two shoppers can never take the last remaining use of the same code.
 * Configured (environment) codes are not counted.
 */
export async function claimDiscount(
  tx: Prisma.TransactionClient,
  discount: { id: string | null }
): Promise<boolean> {
  if (!discount.id) return true;
  const now = new Date();
  const claimed = await tx.$executeRaw`
    UPDATE "DiscountCode"
    SET "usedCount" = "usedCount" + 1, "updatedAt" = ${now}
    WHERE "id" = ${discount.id}
      AND "isActive" = true
      AND ("expiresAt" IS NULL OR "expiresAt" > ${now})
      AND ("maxUses" IS NULL OR "usedCount" < "maxUses")
  `;
  return claimed === 1;
}
