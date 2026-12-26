import { z } from 'zod';

const favoriteSlugSchema = z
  .string()
  .trim()
  .min(1, 'شناسه محصول لازم است.')
  .max(200, 'شناسه محصول خیلی بلند است.');

/** Toggle one product in the signed-in customer's favorites. */
export const favoriteToggleSchema = z.object({
  slug: favoriteSlugSchema,
  saved: z.boolean().optional().default(true),
});

/** Import a batch of saved slugs (e.g. guest favorites when signing in). */
export const favoriteMergeSchema = z.object({
  slugs: z
    .array(favoriteSlugSchema)
    .max(200, 'تعداد محصولات ذخیره‌شده بیش از حد مجاز است.'),
});

export type FavoriteToggleInput = z.infer<typeof favoriteToggleSchema>;
export type FavoriteMergeInput = z.infer<typeof favoriteMergeSchema>;
