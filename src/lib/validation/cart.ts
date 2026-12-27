import { z } from 'zod';

export const cartItemSchema = z.object({
  variantId: z.string().trim().min(1, 'شناسه تنوع کالا لازم است.').max(200),
  quantity: z.number().int().min(1).max(100),
  unitPrice: z.number().int().nonnegative(),
  name: z.string().max(240),
  image: z.string().max(4096),
  slug: z.string().min(1).max(200),
  colorHex: z.string().max(32),
  colorName: z.string().max(120).optional(),
  size: z.string().max(50),
  stock: z.number().int().nonnegative().optional(),
});

export const cartItemsSchema = z.array(cartItemSchema).max(500);

export const cartPayloadSchema = z.object({ items: cartItemsSchema });
