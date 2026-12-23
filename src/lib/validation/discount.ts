import { z } from 'zod';

export const DISCOUNT_CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

const expiresAtField = z
  .union([
    z.literal(''),
    z.null(),
    z.string().datetime({ offset: true, message: 'تاریخ انقضا معتبر نیست.' }),
  ])
  .optional()
  .default(null)
  .transform((value) => (value ? new Date(value) : null));

/** Payload for creating or editing a discount code in the admin panel. */
export const discountCodeCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'کد تخفیف باید دست‌کم ۳ کاراکتر باشد.')
    .max(32, 'کد تخفیف حداکثر ۳۲ کاراکتر است.')
    .regex(DISCOUNT_CODE_PATTERN, 'کد تخفیف فقط می‌تواند حروف انگلیسی، عدد، - و _ باشد.')
    .transform((value) => value.toUpperCase()),
  percent: z
    .number({ invalid_type_error: 'درصد را درست وارد کن (بین ۱ تا ۹۰).' })
    .int('درصد باید عدد صحیح باشد.')
    .min(1, 'درصد باید بین ۱ تا ۹۰ باشد.')
    .max(90, 'درصد باید بین ۱ تا ۹۰ باشد.'),
  maxUses: z
    .union([
      z
        .number({ invalid_type_error: 'سقف استفاده باید عدد باشد.' })
        .int('سقف استفاده باید عدد صحیح باشد.')
        .min(1, 'سقف استفاده باید دست‌کم ۱ باشد.')
        .max(100000, 'سقف استفاده خیلی زیاد است.'),
      z.null(),
    ])
    .optional()
    .default(null),
  expiresAt: expiresAtField,
  isActive: z.boolean().optional().default(true),
});

/** Editing also allows resetting how many times the code has been used. */
export const discountCodeUpdateSchema = discountCodeCreateSchema.extend({
  resetUsedCount: z.boolean().optional().default(false),
});

export type DiscountCodePayload = z.infer<typeof discountCodeCreateSchema>;
export type DiscountCodeUpdate = z.infer<typeof discountCodeUpdateSchema>;
