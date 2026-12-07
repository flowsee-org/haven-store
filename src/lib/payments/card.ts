/**
 * Online Card-to-Card Transfer Payment Domain Helper
 *
 * Validates customer card details for in-house online card-to-card transfers
 * using the Iranian banking network stack (Shetab Luhn + BIN lookup).
 * The surrounding payment environment is intentionally decoupled so a dedicated
 * card-to-card gateway product can replace the processing logic later without
 * touching the storefront UI.
 */

import { isValidShetabCard, getShetabBankInfo } from '../iranian/shetab.ts';

export interface CardPaymentResult {
  valid: boolean;
  bankName?: string;
  bankColor?: string;
  error?: string;
}

export const CARD_PAYMENT_METHOD = 'CARD_TO_CARD';

export function processCardPayment(input: {
  cardNumber: string;
  cardHolder?: string;
}): CardPaymentResult {
  const cardNumber = (input.cardNumber ?? '').replace(/[\s-]/g, '');
  const cardHolder = (input.cardHolder ?? '').trim();

  if (cardHolder.length < 2) {
    return { valid: false, error: 'نام گیرنده کارت الزامی است.' };
  }

  if (!isValidShetabCard(cardNumber)) {
    return { valid: false, error: 'شماره کارت وارد شده معتبر نیست.' };
  }

  const bank = getShetabBankInfo(cardNumber);

  return {
    valid: true,
    bankName: bank?.nameFa,
    bankColor: bank?.color,
  };
}
