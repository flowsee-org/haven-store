import { z } from 'zod';
import { isValidIranianNationalCode } from '../iranian/national-code.ts';
import { isValidIranianMobile, normalizeIranianMobile } from '../iranian/phone-number.ts';

const phoneSchema = z
  .string()
  .min(1, 'شماره موبایلت را وارد کن.')
  .transform((value) => normalizeIranianMobile(value)?.national ?? value)
  .refine(isValidIranianMobile, 'شماره موبایل معتبر نیست. یک شماره مثل ۰۹۱۲۱۲۳۴۵۶۷ وارد کن.');

/** Step 1 of passwordless login — request an OTP. */
export const otpRequestSchema = z.object({ phone: phoneSchema });

/** Step 2 of passwordless login — submit the 6-digit code. */
export const otpVerifySchema = otpRequestSchema.extend({
  code: z.string().regex(/^\d{6}$/, 'کد تأیید باید ۶ رقم باشد.'),
});

/** Admin username/password login. */
export const adminLoginSchema = z.object({
  username: z.string().trim().min(1, 'نام کاربریت را وارد کن.'),
  password: z.string().min(1, 'رمز عبورت را وارد کن.'),
});

/** Customer profile — all fields optional except the display name. */
export const profileSchema = z.object({
  name: z.string().trim().min(2, 'نامت باید حداقل ۲ حرف باشد.').max(60, 'نامت خیلی بلند است. کوتاه‌ترش کن.'),
  email: z
    .union([z.literal(''), z.string().email('ایمیل معتبر نیست. یک نشانی مثل name@example.com وارد کن.')])
    .optional()
    .default(''),
  nationalCode: z
    .union([z.literal(''), z.string().refine(isValidIranianNationalCode, 'کد ملی معتبر نیست. ۱۰ رقم را بدون فاصله وارد کن.')])
    .optional()
    .default(''),
});

export type ProfileInput = z.infer<typeof profileSchema>;
