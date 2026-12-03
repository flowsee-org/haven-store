/**
 * Iranian Currency (Toman & Rial) Formatting & Financial Math Module
 *
 * Rules:
 * - 1 Toman (IRT) = 10 Rials (IRR)
 * - Standard 1403 Budget Law VAT Rate: 10%
 * - Zero decimal places for Tomans
 * - Strict BigInt support for integer financial accuracy
 */

import { toAsciiDigits } from './national-code.ts';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Converts English/ASCII digits to localized Persian Unicode digits (۰-۹).
 */
export function toPersianDigits(input: string | number | bigint | null | undefined): string {
  if (input === null || input === undefined) return '';
  const str = input.toString();
  return str.replace(/\d/g, (char) => PERSIAN_DIGITS[parseInt(char, 10)]);
}

/**
 * Converts a Toman amount to Rials for Shaparak payment gateways (1 Toman = 10 Rials).
 */
export function tomanToRial(toman: bigint | number): bigint {
  const val = typeof toman === 'number' ? BigInt(Math.round(toman)) : toman;
  return val * 10n;
}

/**
 * Converts a Rial amount to Tomans (10 Rials = 1 Toman).
 */
export function rialToToman(rial: bigint | number): bigint {
  const val = typeof rial === 'number' ? BigInt(Math.round(rial)) : rial;
  return val / 10n;
}

/**
 * Formats an integer Toman amount into a localized Persian formatted string
 * with 3-digit comma separation and an optional "تومان" suffix.
 *
 * Example: formatToman(1250000n) => "۱,۲۵۰,۰۰۰ تومان"
 */
export function formatToman(amount: bigint | number | string, includeUnit: boolean = true): string {
  let numStr: string;

  if (typeof amount === 'string') {
    const ascii = toAsciiDigits(amount).replace(/[^\d-]/g, '');
    numStr = ascii || '0';
  } else if (typeof amount === 'bigint') {
    numStr = amount.toString();
  } else {
    numStr = Math.round(amount).toString();
  }

  // 3-digit comma separation
  const separated = numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const persianFormatted = toPersianDigits(separated);

  return includeUnit ? `${persianFormatted} تومان` : persianFormatted;
}

/**
 * Formats an integer Rial amount with 3-digit comma separation and "ریال" suffix.
 */
export function formatRial(amount: bigint | number | string, includeUnit: boolean = true): string {
  let numStr: string;

  if (typeof amount === 'string') {
    const ascii = toAsciiDigits(amount).replace(/[^\d-]/g, '');
    numStr = ascii || '0';
  } else if (typeof amount === 'bigint') {
    numStr = amount.toString();
  } else {
    numStr = Math.round(amount).toString();
  }

  const separated = numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const persianFormatted = toPersianDigits(separated);

  return includeUnit ? `${persianFormatted} ریال` : persianFormatted;
}

/**
 * Calculates 10% Iranian Value-Added Tax (VAT) on a taxable amount in Tomans.
 * Uses exact integer arithmetic: (taxable * 10) / 100.
 */
export function calculateVat(taxableAmountToman: bigint | number): bigint {
  const val = typeof taxableAmountToman === 'number' ? BigInt(Math.round(taxableAmountToman)) : taxableAmountToman;
  if (val <= 0n) return 0n;
  return (val * 10n) / 100n;
}

export interface OrderItemCalculationInput {
  unitPriceToman: bigint | number;
  unitDiscountToman?: bigint | number;
  quantity: number;
  isTaxExempt?: boolean;
}

export interface OrderFinancialSummary {
  subtotalToman: bigint;
  itemDiscountsToman: bigint;
  taxableSubtotalToman: bigint;
  vatAmountToman: bigint;
  couponDiscountToman: bigint;
  shippingFeeToman: bigint;
  finalPayableToman: bigint;
}

/**
 * Computes the complete deterministic financial breakdown for an order.
 * Pipeline:
 * 1. Gross Subtotal = sum(unitPrice * quantity)
 * 2. Item Discounts = sum(unitDiscount * quantity)
 * 3. Taxable Subtotal = Gross Subtotal - Item Discounts
 * 4. 10% VAT = sum(lineTaxable * 0.10) for non-exempt items
 * 5. Net Before Shipping = max(0, Taxable Subtotal + VAT - Coupon Discount)
 * 6. Final Payable = Net Before Shipping + Shipping Fee
 */
export function calculateOrderFinancials(
  items: OrderItemCalculationInput[],
  couponDiscountToman: bigint | number = 0n,
  shippingFeeToman: bigint | number = 0n
): OrderFinancialSummary {
  let subtotal = 0n;
  let itemDiscounts = 0n;
  let totalVat = 0n;

  for (const item of items) {
    const qty = BigInt(Math.max(1, Math.floor(item.quantity)));
    const price = typeof item.unitPriceToman === 'number' ? BigInt(Math.round(item.unitPriceToman)) : item.unitPriceToman;
    const discount = typeof item.unitDiscountToman === 'number' ? BigInt(Math.round(item.unitDiscountToman)) : (item.unitDiscountToman ?? 0n);

    const lineGross = price * qty;
    const lineDiscount = discount * qty;
    const lineTaxable = lineGross > lineDiscount ? lineGross - lineDiscount : 0n;
    const lineVat = item.isTaxExempt ? 0n : calculateVat(lineTaxable);

    subtotal += lineGross;
    itemDiscounts += lineDiscount;
    totalVat += lineVat;
  }

  const coupon = typeof couponDiscountToman === 'number' ? BigInt(Math.round(couponDiscountToman)) : couponDiscountToman;
  const shipping = typeof shippingFeeToman === 'number' ? BigInt(Math.round(shippingFeeToman)) : shippingFeeToman;

  const taxableSubtotal = subtotal > itemDiscounts ? subtotal - itemDiscounts : 0n;
  const preShipping = taxableSubtotal + totalVat - coupon;
  const netPayable = preShipping > 0n ? preShipping : 0n;
  const finalPayable = netPayable + (shipping > 0n ? shipping : 0n);

  return {
    subtotalToman: subtotal,
    itemDiscountsToman: itemDiscounts,
    taxableSubtotalToman: taxableSubtotal,
    vatAmountToman: totalVat,
    couponDiscountToman: coupon,
    shippingFeeToman: shipping,
    finalPayableToman: finalPayable,
  };
}

/**
 * Converts a numeric amount to Persian words (حروف فارسی) for invoices.
 * Supports numbers up to 999 billion.
 */
export function numberToPersianWords(amount: number | bigint): string {
  const num = typeof amount === 'bigint' ? Number(amount) : Math.round(amount);
  if (num === 0) return 'صفر';
  if (num < 0) return `منفی ${numberToPersianWords(Math.abs(num))}`;

  const ones = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
  const teens = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
  const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
  const hundreds = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
  const scales = ['', 'هزار', 'میلیون', 'میلیارد', 'تریلیون'];

  function convertGroup(n: number): string {
    const parts: string[] = [];
    const h = Math.floor(n / 100);
    const remainder = n % 100;

    if (h > 0) parts.push(hundreds[h]);

    if (remainder >= 10 && remainder < 20) {
      parts.push(teens[remainder - 10]);
    } else {
      const t = Math.floor(remainder / 10);
      const o = remainder % 10;
      if (t > 0) parts.push(tens[t]);
      if (o > 0) parts.push(ones[o]);
    }

    return parts.join(' و ');
  }

  const groups: string[] = [];
  let temp = num;
  let scaleIndex = 0;

  while (temp > 0 && scaleIndex < scales.length) {
    const groupVal = temp % 1000;
    if (groupVal > 0) {
      const groupText = convertGroup(groupVal);
      const scaleName = scales[scaleIndex];
      groups.unshift(scaleName ? `${groupText} ${scaleName}` : groupText);
    }
    temp = Math.floor(temp / 1000);
    scaleIndex++;
  }

  return groups.join(' و ');
}
