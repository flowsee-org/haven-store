import { z } from 'zod';
import { normalizeIranianMobile } from '../iranian/phone-number.ts';

export const orderItemSchema = z.object({
  variantId: z.string().trim().min(1, 'شناسه تنوع محصول الزامی است.'),
  quantity: z
    .number({ invalid_type_error: 'تعداد باید عدد صحیح مثبت باشد.' })
    .int('تعداد باید عدد صحیح باشد.')
    .min(1, 'تعداد باید حداقل ۱ باشد.')
    .max(100, 'حداکثر تعداد مجاز در هر ردیف ۱۰۰ عدد است.'),
});

export const orderPayloadSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'نام خریدار باید حداقل ۲ کاراکتر باشد.')
    .max(120),
  customerEmail: z
    .string()
    .trim()
    .email('پست الکترونیکی معتبر نیست.')
    .max(200)
    .optional()
    .default(''),
  customerPhone: z
    .string()
    .trim()
    .refine((value) => normalizeIranianMobile(value) !== null, {
      message: 'شماره موبایل معتبر نیست.',
    })
    .transform((value) => normalizeIranianMobile(value)!.national),
  address: z
    .string()
    .trim()
    .min(5, 'آدرس باید حداقل ۵ کاراکتر باشد.')
    .max(500),
  postalCode: z.string().trim().max(20).optional().default(''),
  items: z
    .array(orderItemSchema)
    .min(1, 'سبد خرید نمی‌تواند خالی باشد.')
    .max(50),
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
