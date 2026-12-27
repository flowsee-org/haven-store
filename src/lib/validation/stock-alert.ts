import { z } from 'zod';

export const stockAlertRequestSchema = z.object({
  productSlug: z
    .string()
    .trim()
    .min(1, 'محصول مشخص نیست.')
    .max(200, 'شناسه محصول معتبر نیست.'),
  size: z
    .string()
    .trim()
    .min(1, 'سایز مورد نظر را انتخاب کن.')
    .max(50, 'سایز انتخاب‌شده معتبر نیست.'),
  colorName: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
});

export type StockAlertRequestInput = z.infer<typeof stockAlertRequestSchema>;
