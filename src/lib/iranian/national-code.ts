/**
 * Iranian National Code (کد ملی) Validation & Normalization Module
 *
 * Implements the official Mod-11 checksum algorithm specified by the
 * National Organization for Civil Registration of Iran (ثبت احوال کشور).
 */

/**
 * Normalizes Persian (۰-۹) and Arabic (٠-٩) digits to ASCII (0-9).
 */
export function toAsciiDigits(input: string): string {
  if (!input) return '';
  return input
    .replace(/[۰-۹]/g, (d) => (d.charCodeAt(0) - 1776).toString())
    .replace(/[٠-٩]/g, (d) => (d.charCodeAt(0) - 1632).toString());
}

/**
 * Validates an Iranian National Code (کد ملی) using the official Mod-11 algorithm.
 *
 * Checks:
 * 1. String presence and character sanitization (handles Persian/Arabic digits).
 * 2. Exact 10-digit length requirement.
 * 3. Rejection of identical repeating sequences (0000000000, 1111111111, ..., 9999999999).
 * 4. Mod-11 weighted checksum verification:
 *    - Sum = (d0*10) + (d1*9) + (d2*8) + ... + (d8*2)
 *    - Remainder = Sum % 11
 *    - If Remainder < 2 => checkDigit === Remainder
 *    - If Remainder >= 2 => checkDigit === (11 - Remainder)
 *
 * @param input Raw input string containing the 10-digit national code
 * @returns true if valid, false otherwise
 */
export function isValidIranianNationalCode(input: string | null | undefined): boolean {
  if (!input || typeof input !== 'string') {
    return false;
  }

  // Convert Persian and Arabic digits to ASCII and remove any hyphens/whitespace
  const cleaned = toAsciiDigits(input).replace(/[\s-]/g, '').trim();

  // Must consist of exactly 10 ASCII numeric digits
  if (!/^\d{10}$/.test(cleaned)) {
    return false;
  }

  // Reject identical repeating digits (e.g. 0000000000, 1111111111, ..., 9999999999)
  if (/^(\d)\1{9}$/.test(cleaned)) {
    return false;
  }

  const checkDigit = parseInt(cleaned.charAt(9), 10);
  let weightedSum = 0;

  for (let i = 0; i < 9; i++) {
    weightedSum += parseInt(cleaned.charAt(i), 10) * (10 - i);
  }

  const remainder = weightedSum % 11;

  if (remainder < 2) {
    return checkDigit === remainder;
  } else {
    return checkDigit === 11 - remainder;
  }
}

/**
 * Normalizes an Iranian national code by converting Persian/Arabic digits,
 * stripping whitespace/hyphens, and padding leading zeros if 8 or 9 digits.
 *
 * @param input Raw input string
 * @returns 10-digit string if structurally valid and passes Mod-11, null otherwise
 */
export function normalizeIranianNationalCode(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') {
    return null;
  }

  const cleaned = toAsciiDigits(input).replace(/[\s-]/g, '').trim();

  // If 8 or 9 digits, pad leading zeros (e.g., historical codes with leading zeroes omitted)
  if (/^\d{8,10}$/.test(cleaned)) {
    const padded = cleaned.padStart(10, '0');
    if (isValidIranianNationalCode(padded)) {
      return padded;
    }
  }

  return null;
}
