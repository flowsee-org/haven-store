import { randomBytes } from 'node:crypto';
import { z } from 'zod';

/**
 * Safely parses a JSON-encoded string array of product image URLs.
 */
export function parseImagesJson(raw: string | null | undefined): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

function normalizeSlugSegment(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Produces a URL-safe product slug from an explicit slug or product title.
 * When generated from title (or empty explicit slug), appends a random hex suffix
 * to reduce unique-constraint collisions.
 */
export function slugifyProductTitle(title: string, explicitSlug?: string): string {
  const explicitClean = explicitSlug ? normalizeSlugSegment(explicitSlug) : '';
  if (explicitClean) {
    return explicitClean;
  }
  const base = normalizeSlugSegment(title) || 'product';
  const suffix = randomBytes(3).toString('hex');
  return `${base}-${suffix}`;
}

export const productVariantSchema = z.object({
  colorName: z.string().trim().min(1, 'نام رنگ الزامی است.').max(60),
  colorHex: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{3,8}$/, 'کد رنگ باید به فرمت Hex معتبر باشد.')
    .transform((value) => value.toLowerCase()),
  size: z.string().trim().min(1, 'سایز الزامی است.').max(30),
  stock: z.coerce
    .number()
    .int('موجودی باید عدد صحیح باشد.')
    .min(0, 'موجودی نمی‌تواند منفی باشد.'),
  priceDiff: z.coerce
    .number()
    .int('اختلاف قیمت باید عدد صحیح باشد.')
    .optional()
    .default(0),
});

export const productPayloadSchema = z
  .object({
    title: z.string().trim().min(1, 'عنوان محصول الزامی است.').max(200),
    slug: z.string().trim().max(200).optional(),
    description: z.string().trim().max(4000).optional().default(''),
    category: z.string().trim().min(1, 'دسته‌بندی الزامی است.').max(100).optional().default('عمومی'),
    pattern: z.string().trim().max(100).optional().default('ساده'),
    basePrice: z.coerce
      .number()
      .int('قیمت پایه باید عدد صحیح باشد.')
      .min(1000, 'قیمت پایه باید حداقل ۱۰۰۰ تومان باشد.'),
    images: z.array(z.string().trim().min(1)).max(20).optional().default([]),
    isActive: z.boolean().optional().default(true),
    variants: z
      .array(productVariantSchema)
      .min(1, 'حداقل یک تنوع رنگ و سایز الزامی است.'),
  })
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    data.variants.forEach((variant, idx) => {
      const key = `${variant.colorHex.toLowerCase()}::${variant.size.toLowerCase()}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['variants', idx],
          message: `تنوع تکراری برای رنگ ${variant.colorName} و سایز ${variant.size} مجاز نیست.`,
        });
      }
      seen.add(key);
    });
  });

export type ProductPayload = z.infer<typeof productPayloadSchema>;
export type ProductVariantPayload = z.infer<typeof productVariantSchema>;
