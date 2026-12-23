export interface ConfiguredDiscount {
  code: string;
  percent: number;
}

/** A discount code resolved from the database or from CHECKOUT_DISCOUNT_CODES. */
export interface ResolvedDiscount {
  /** DiscountCode row id; null for values configured in the environment. */
  id: string | null;
  code: string;
  percent: number;
  source: 'database' | 'config';
}

export interface DiscountCodeState {
  isActive: boolean;
  expiresAt?: Date | string | null;
  maxUses?: number | null;
  usedCount?: number | null;
}

/** Why a saved discount code cannot be used right now, or null when it can. */
export function discountUnavailableReason(
  state: DiscountCodeState,
  now: Date = new Date()
): string | null {
  if (!state.isActive) return 'این کد تخفیف فعلاً غیرفعال است.';
  if (state.expiresAt) {
    const expiresAt = state.expiresAt instanceof Date ? state.expiresAt : new Date(state.expiresAt);
    if (!Number.isNaN(expiresAt.getTime()) && expiresAt.getTime() <= now.getTime()) {
      return 'مهلت این کد تخفیف تمام شده است.';
    }
  }
  if (typeof state.maxUses === 'number' && (state.usedCount ?? 0) >= state.maxUses) {
    return 'این کد تخفیف به سقف استفاده‌اش رسیده است.';
  }
  return null;
}

/** Reads active promotions from CHECKOUT_DISCOUNT_CODES as CODE:PERCENT pairs. */
export function getConfiguredDiscount(
  code: string,
  configuredCodes = process.env.CHECKOUT_DISCOUNT_CODES ?? ''
): ConfiguredDiscount | null {
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) return null;

  for (const entry of configuredCodes.split(',')) {
    const [rawCode, rawPercent] = entry.trim().split(':');
    const configuredCode = rawCode?.trim().toUpperCase();
    const percent = Number(rawPercent?.trim());
    if (
      configuredCode === normalizedCode &&
      /^[A-Z0-9_-]{3,32}$/.test(configuredCode) &&
      Number.isInteger(percent) &&
      percent > 0 &&
      percent <= 90
    ) {
      return { code: configuredCode, percent };
    }
  }

  return null;
}

export function calculateCouponDiscountToman(subtotalToman: number, percent: number): number {
  if (!Number.isSafeInteger(subtotalToman) || subtotalToman <= 0) return 0;
  if (!Number.isInteger(percent) || percent <= 0 || percent > 90) return 0;
  return Math.floor((subtotalToman * percent) / 100);
}
