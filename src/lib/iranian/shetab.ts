/**
 * Iranian Shetab Interbank Card (کارت بانکی شتاب) Validation & BIN Identification
 *
 * Implements the standard ISO/IEC 7812 Mod-10 Luhn algorithm and 6-digit
 * Bank Identification Number (BIN) mapping for the Iranian Shetab banking network.
 */

import { toAsciiDigits } from './national-code.ts';
import { toPersianDigits } from './currency.ts';

export interface ShetabBankInfo {
  bin: string;
  nameEn: string;
  nameFa: string;
  color: string;
  isNeobank?: boolean;
}

/**
 * 6-digit Bank Identification Number (BIN) dictionary for Iranian banks.
 */
export const SHETAB_BANK_BINS: Record<string, Omit<ShetabBankInfo, 'bin'>> = {
  '603799': { nameEn: 'Bank Melli Iran', nameFa: 'بانک ملی ایران', color: '#ffcc00' },
  '589210': { nameEn: 'Bank Sepah', nameFa: 'بانک سپه', color: '#ffd700' },
  '627648': { nameEn: 'Tosee Saderat', nameFa: 'بانک توسعه صادرات', color: '#006633' },
  '627961': { nameEn: 'Sanat o Madan', nameFa: 'بانک صنعت و معدن', color: '#808080' },
  '603770': { nameEn: 'Keshavarzi', nameFa: 'بانک کشاورزی', color: '#008000' },
  '628023': { nameEn: 'Maskan', nameFa: 'بانک مسکن', color: '#ff6600' },
  '627760': { nameEn: 'Post Bank', nameFa: 'پست بانک ایران', color: '#004d00' },
  '502908': { nameEn: 'Tosee Taavon', nameFa: 'بانک توسعه تعاون', color: '#003366' },
  '627412': { nameEn: 'Eghtesad Novin', nameFa: 'بانک اقتصاد نوین', color: '#660066' },
  '622106': { nameEn: 'Parsian', nameFa: 'بانک پارسیان', color: '#990000' },
  '502229': { nameEn: 'Pasargad', nameFa: 'بانک پاسارگاد', color: '#ffcc00' },
  '627488': { nameEn: 'Karafarin', nameFa: 'بانک کارآفرین', color: '#008080' },
  '621986': { nameEn: 'Saman', nameFa: 'بانک سامان', color: '#00aae4' },
  '639346': { nameEn: 'Sina', nameFa: 'بانک سینا', color: '#003399' },
  '639607': { nameEn: 'Sarmayeh', nameFa: 'بانک سرمایه', color: '#0099ff' },
  '636214': { nameEn: 'Ayandeh', nameFa: 'بانک آینده', color: '#862633' },
  '504706': { nameEn: 'Shahr', nameFa: 'بانک شهر', color: '#e60000' },
  '502806': { nameEn: 'Shahr', nameFa: 'بانک شهر', color: '#e60000' },
  '505785': { nameEn: 'Iran Zamin', nameFa: 'بانک ایران زمین', color: '#663399' },
  '606373': { nameEn: 'Mehr Iran', nameFa: 'بانک قرض الحسنه مهر ایران', color: '#009933' },
  '610433': { nameEn: 'Mellat', nameFa: 'بانک ملت', color: '#cc0000' },
  '991975': { nameEn: 'Mellat', nameFa: 'بانک ملت', color: '#cc0000' },
  '585983': { nameEn: 'Tejarat', nameFa: 'بانک تجارت', color: '#003399' },
  '627353': { nameEn: 'Tejarat', nameFa: 'بانک تجارت', color: '#003399' },
  '603769': { nameEn: 'Saderat', nameFa: 'بانک صادرات ایران', color: '#000066' },
  '628157': { nameEn: 'Tosee', nameFa: 'مؤسسه اعتباری توسعه', color: '#003366' },
  '505801': { nameEn: 'Kousar', nameFa: 'مؤسسه اعتباری کوثر', color: '#009999' },
  '606256': { nameEn: 'Melal', nameFa: 'مؤسسه اعتباری ملل', color: '#660000' },
  '823637': { nameEn: 'BluBank (Saman)', nameFa: 'بلوبانک (سامان)', color: '#0066ff', isNeobank: true },
};

/**
 * Validates a 16-digit Shetab card number using standard Luhn mod-10 algorithm.
 *
 * Algorithm:
 * - Read digits left to right.
 * - Multiply digits at even indices (0, 2, 4, ..., 14) by 2.
 * - If result > 9, subtract 9.
 * - Sum all processed values with digits at odd indices.
 * - Sum must be divisible by 10 (sum % 10 === 0).
 */
export function isValidShetabCard(cardNumber: string | null | undefined): boolean {
  if (!cardNumber || typeof cardNumber !== 'string') {
    return false;
  }

  // Sanitize input: convert Persian digits and remove spaces/dashes
  const clean = toAsciiDigits(cardNumber).replace(/[\s-]/g, '').trim();

  // Must be strictly 16 numeric digits
  if (!/^\d{16}$/.test(clean)) {
    return false;
  }

  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let digit = parseInt(clean.charAt(i), 10);
    if (i % 2 === 0) {
      digit *= 2;
      if (digit > 9) {
        digit -= 9;
      }
    }
    sum += digit;
  }

  return sum % 10 === 0;
}

/**
 * Resolves Iranian bank information from the first 6 digits (BIN) of a card.
 */
export function getShetabBankInfo(cardNumber: string | null | undefined): ShetabBankInfo | null {
  if (!cardNumber || typeof cardNumber !== 'string') {
    return null;
  }

  const clean = toAsciiDigits(cardNumber).replace(/[\s-]/g, '').trim();
  if (clean.length < 6) {
    return null;
  }

  const bin = clean.substring(0, 6);
  const bank = SHETAB_BANK_BINS[bin];

  if (!bank) {
    return null;
  }

  return {
    bin,
    ...bank,
  };
}

/**
 * Formats a 16-digit card number with 4-digit grouping and optional masking.
 *
 * Example:
 * formatShetabCard('6104337812345678') => '۶۱۰۴-۳۳۷۸-۱۲۳۴-۵۶۷۸'
 * formatShetabCard('6104337812345678', true) => '۶۱۰۴-۳۳**-****-۵۶۷۸'
 */
export function formatShetabCard(cardNumber: string, mask: boolean = false): string {
  const clean = toAsciiDigits(cardNumber).replace(/[\s-]/g, '').trim();
  if (clean.length !== 16) {
    return cardNumber;
  }

  let part1 = clean.substring(0, 4);
  let part2 = mask ? `${clean.substring(4, 6)}**` : clean.substring(4, 8);
  let part3 = mask ? '****' : clean.substring(8, 12);
  let part4 = clean.substring(12, 16);

  const formatted = `${part1}-${part2}-${part3}-${part4}`;
  return toPersianDigits(formatted);
}
