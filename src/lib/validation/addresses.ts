import { z } from 'zod';
import { toAsciiDigits } from '../iranian/national-code.ts';
import { normalizeIranianMobile } from '../iranian/phone-number.ts';

const titleField = z
  .string()
  .trim()
  .min(1, 'عنوان آدرس را وارد کن؛ مثل خانه.')
  .max(80, 'عنوان آدرس حداکثر ۸۰ کاراکتر است.');

const recipientNameField = z
  .string()
  .trim()
  .min(2, 'نام گیرنده را وارد کن.')
  .max(120, 'نام گیرنده حداکثر ۱۲۰ کاراکتر است.');

const recipientPhoneField = z
  .string()
  .trim()
  .refine((value) => normalizeIranianMobile(value) !== null, {
    message: 'شماره موبایل گیرنده معتبر نیست؛ مثل 09121234567.',
  })
  .transform((value) => normalizeIranianMobile(value)!.national);

const cityField = z
  .string()
  .trim()
  .min(2, 'شهر را وارد کن.')
  .max(80, 'نام شهر حداکثر ۸۰ کاراکتر است.');

const postalCodeField = z
  .string()
  .trim()
  .max(20, 'کد پستی حداکثر ۲۰ کاراکتر است.')
  .transform((value) => toAsciiDigits(value).replace(/\D/g, ''))
  .refine((value) => value === '' || value.length === 10, {
    message: 'کد پستی باید دقیقاً ۱۰ رقم باشد.',
  });

const addressLineField = z
  .string()
  .trim()
  .min(5, 'آدرس کامل را وارد کن؛ خیابان، کوچه و پلاک.')
  .max(500, 'آدرس حداکثر ۵۰۰ کاراکتر است.');

/** New delivery address saved against the signed-in customer's account. */
export const addressInputSchema = z.object({
  title: titleField,
  recipientName: recipientNameField,
  recipientPhone: recipientPhoneField,
  city: cityField,
  postalCode: postalCodeField.optional().default(''),
  addressLine: addressLineField,
  isDefault: z.boolean().optional(),
});

/** Partial edit (full form fields or just `{ isDefault: true }`). */
export const addressUpdateSchema = z
  .object({
    title: titleField.optional(),
    recipientName: recipientNameField.optional(),
    recipientPhone: recipientPhoneField.optional(),
    city: cityField.optional(),
    postalCode: postalCodeField.optional(),
    addressLine: addressLineField.optional(),
    isDefault: z.boolean().optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'اطلاعات آدرس معتبر نیست.',
  });

export type AddressInput = z.infer<typeof addressInputSchema>;
export type AddressUpdateInput = z.infer<typeof addressUpdateSchema>;
