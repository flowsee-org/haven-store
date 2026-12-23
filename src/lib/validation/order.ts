import { z } from 'zod';
import { normalizeIranianMobile } from '../iranian/phone-number.ts';

export const orderItemSchema = z.object({
  variantId: z.string().trim().min(1, 'محصولی رو برای سفارش انتخاب کن.'),
  quantity: z
    .number({ invalid_type_error: 'تعداد رو درست وارد کن (بین ۱ تا ۱۰۰).' })
    .int('تعداد رو درست وارد کن (بین ۱ تا ۱۰۰).')
    .min(1, 'تعداد رو درست وارد کن (بین ۱ تا ۱۰۰).')
    .max(100, 'تعداد رو درست وارد کن (بین ۱ تا ۱۰۰).'),
});

export const DELIVERY_SLOT_IDS = ['morning', 'midday', 'evening'] as const;

export const DELIVERY_TIME_SLOTS = [
  { value: 'morning', label: 'صبح', window: '۹ تا ۱۲' },
  { value: 'midday', label: 'ظهر', window: '۱۲ تا ۱۶' },
  { value: 'evening', label: 'عصر', window: '۱۶ تا ۲۰' },
] as const;

export function deliverySlotLabel(value: string | null | undefined): string {
  return DELIVERY_TIME_SLOTS.find((slot) => slot.value === value)?.label ?? 'ثبت نشده';
}

export const orderPayloadSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'نام و نام خانوادگیت رو وارد کن.')
    .max(120, 'نام و نام خانوادگیت رو کوتاه‌تر وارد کن (حداکثر ۱۲۰ کاراکتر).'),
  customerEmail: z
    .union([
      z
        .string()
        .trim()
        .email('پست الکترونیکی رو چک کن (مثل: sara@example.com).')
        .max(200, 'پست الکترونیکی رو کوتاه‌تر وارد کن (حداکثر ۲۰۰ کاراکتر).'),
      z.literal(''),
    ])
    .optional()
    .default(''),
  customerPhone: z
    .string()
    .trim()
    .refine((value) => normalizeIranianMobile(value) !== null, {
      message: 'شماره موبایلت رو چک کن (مثل: 09121234567).',
    })
    .transform((value) => normalizeIranianMobile(value)!.national),
  address: z
    .string()
    .trim()
    .min(5, 'آدرس رو کامل وارد کن (حداقل ۵ کاراکتر).')
    .max(500, 'آدرس رو کوتاه‌تر وارد کن (حداکثر ۵۰۰ کاراکتر).'),
  postalCode: z
    .string()
    .trim()
    .max(20, 'کد پستی حداکثر ۲۰ کاراکتر است.')
    .optional()
    .default(''),
  deliverySlot: z.enum(DELIVERY_SLOT_IDS, {
    errorMap: () => ({ message: 'زمان پیشنهادی تحویل را انتخاب کن.' }),
  }),
  discountCode: z.string().trim().max(32, 'کد تخفیف معتبر نیست.').optional().default('').transform((value) => value.toUpperCase()),
  items: z
    .array(orderItemSchema)
    .min(1, 'سبد خریدت خالیه. قبل از ثبت سفارش، محصولی اضافه کن.')
    .max(50, 'حداکثر ۵۰ قلم کالا در یک سفارش مجاز است.'),
});

export const discountValidationSchema = z.object({
  code: z.string().trim().min(1, 'کد تخفیف را وارد کن.').max(32, 'کد تخفیف معتبر نیست.'),
  items: z.array(orderItemSchema).min(1, 'سبد خریدت خالی است.'),
});

export type OrderPayload = z.infer<typeof orderPayloadSchema>;
export type OrderItemInput = z.infer<typeof orderItemSchema>;

/**
 * Aggregates duplicate variantId rows so stock validation and decrements
 * operate atomically on the total requested quantity per variant.
 */
export function mergeOrderItems(
  items: ReadonlyArray<OrderItemInput>
): OrderItemInput[] {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.variantId, (merged.get(item.variantId) ?? 0) + item.quantity);
  }
  return Array.from(merged, ([variantId, quantity]) => ({ variantId, quantity }));
}
