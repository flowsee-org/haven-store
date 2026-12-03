/**
 * Iranian Mobile Phone Number Normalization & Validation Module
 *
 * Supports all national and international input representations across
 * major Iranian operators: MCI (Hamrah-e Aval), MTN Irancell, RighTel,
 * Shatel Mobile, and SamanTel.
 */

import { toAsciiDigits } from './national-code.ts';

export interface NormalizedIranianMobile {
  national: string;     // Canonical national format: 09121234567
  e164: string;         // E.164 international format: +989121234567
  core: string;         // 10-digit number without leading 0: 9121234567
  operator: IranianOperator;
}

export type IranianOperator =
  | 'MCI'          // همراه اول
  | 'IRANCELL'     // ایرانسل
  | 'RIGHTEL'      // رایتل
  | 'SHATEL_MOBILE'// شاتل موبایل
  | 'SAMANTEL'     // سامان‌تل
  | 'OTHER_IRANIAN';

/**
 * Matches valid Iranian mobile formats:
 * - +989XXXXXXXXX
 * - 00989XXXXXXXXX
 * - 989XXXXXXXXX
 * - 09XXXXXXXXX
 * - 9XXXXXXXXX
 */
const IRANIAN_MOBILE_REGEX = /^(?:\+98|0098|98|0)?(9\d{9})$/;

/**
 * Determines operator identity from normalized 4-digit prefix (09XX).
 */
export function detectIranianOperator(prefix: string): IranianOperator {
  // MCI (همراه اول)
  if (/^09(1[0-9]|9[0-6])$/.test(prefix)) {
    return 'MCI';
  }
  // MTN Irancell (ایرانسل)
  if (/^09(3[035-9]|0[0-5])$/.test(prefix)) {
    return 'IRANCELL';
  }
  // RighTel (رایتل)
  if (/^09(2[0-3])$/.test(prefix)) {
    return 'RIGHTEL';
  }
  // Shatel Mobile (شاتل موبایل)
  if (/^09(98)$/.test(prefix)) {
    return 'SHATEL_MOBILE';
  }
  // SamanTel (سامان‌تل)
  if (/^09(99)$/.test(prefix)) {
    return 'SAMANTEL';
  }

  return 'OTHER_IRANIAN';
}

/**
 * Validates whether an input string is a valid Iranian mobile number.
 * Handles Persian/Arabic digits, international prefixes (+98, 0098, 98),
 * and standard national 09... formats.
 */
export function isValidIranianMobile(input: string | null | undefined): boolean {
  if (!input || typeof input !== 'string') {
    return false;
  }

  const cleaned = toAsciiDigits(input).replace(/[^\d+]/g, '').trim();
  return IRANIAN_MOBILE_REGEX.test(cleaned);
}

/**
 * Normalizes any Iranian mobile number representation into canonical
 * national format (09XXXXXXXXX) and international E.164 (+989XXXXXXXXX).
 *
 * @param input Raw mobile string
 * @returns Normalized phone object or null if invalid
 */
export function normalizeIranianMobile(input: string | null | undefined): NormalizedIranianMobile | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const cleaned = toAsciiDigits(input).replace(/[^\d+]/g, '').trim();
  const match = cleaned.match(IRANIAN_MOBILE_REGEX);

  if (!match) {
    return null;
  }

  const core = match[1]; // 9XXXXXXXXX (10 digits)
  const national = `0${core}`;
  const e164 = `+98${core}`;
  const prefix = national.substring(0, 4);
  const operator = detectIranianOperator(prefix);

  return {
    national,
    e164,
    core,
    operator,
  };
}

/**
 * Canonicalizes an Iranian mobile input to 09XXXXXXXXX or throws Error.
 */
export function canonicalizeIranianMobile(raw: string): string {
  const result = normalizeIranianMobile(raw);
  if (!result) {
    throw new Error('شماره موبایل وارد شده نامعتبر است.');
  }
  return result.national;
}
