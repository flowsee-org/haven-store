export type CartItem = {
  variantId: string;
  quantity: number;
  unitPrice: number;
  name: string;
  image: string;
  slug: string;
  colorHex: string;
  colorName?: string;
  size: string;
  /** Stock of this variant when it was added, so the cart never asks for more. */
  stock?: number;
};

const MAX_LINE_QUANTITY = 100;

/** Most units of a line the cart allows: the variant's stock when known. */
export function cartLineLimit(stock: number | undefined): number {
  if (typeof stock !== 'number' || !Number.isFinite(stock)) return MAX_LINE_QUANTITY;
  return Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.trunc(stock)));
}

/** Drops malformed browser/database rows and combines duplicate variant lines. */
export function normalizeCartItems(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  const items = new Map<string, CartItem>();

  for (const valueItem of value) {
    if (!valueItem || typeof valueItem !== 'object') continue;
    const item = valueItem as Record<string, unknown>;
    if (
      typeof item.variantId !== 'string' || !item.variantId ||
      typeof item.name !== 'string' ||
      typeof item.image !== 'string' ||
      typeof item.slug !== 'string' ||
      typeof item.colorHex !== 'string' ||
      typeof item.size !== 'string' ||
      typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) ||
      typeof item.unitPrice !== 'number' || !Number.isFinite(item.unitPrice)
    ) continue;

    const stock = typeof item.stock === 'number' && Number.isFinite(item.stock)
      ? Math.max(0, Math.trunc(item.stock))
      : undefined;
    const colorName = typeof item.colorName === 'string' ? item.colorName : undefined;
    const normalized: CartItem = {
      variantId: item.variantId,
      quantity: Math.max(1, Math.min(cartLineLimit(stock), Math.trunc(item.quantity))),
      unitPrice: Math.max(0, Math.trunc(item.unitPrice)),
      name: item.name,
      image: item.image,
      slug: item.slug,
      colorHex: item.colorHex,
      ...(colorName ? { colorName } : {}),
      size: item.size,
      ...(stock !== undefined ? { stock } : {}),
    };
    const existing = items.get(normalized.variantId);
    items.set(
      normalized.variantId,
      existing
        ? {
            ...existing,
            ...normalized,
            quantity: Math.min(
              cartLineLimit(normalized.stock ?? existing.stock),
              existing.quantity + normalized.quantity
            ),
          }
        : normalized
    );
  }

  return Array.from(items.values());
}

/** Combines guest and account carts without duplicating a variant line. */
export function mergeCartItems(current: unknown, incoming: unknown): CartItem[] {
  const merged = new Map(normalizeCartItems(current).map((item) => [item.variantId, item]));
  for (const item of normalizeCartItems(incoming)) {
    const existing = merged.get(item.variantId);
    merged.set(
      item.variantId,
      existing
        ? {
            ...existing,
            ...item,
            quantity: Math.min(
              cartLineLimit(item.stock ?? existing.stock),
              existing.quantity + item.quantity
            ),
          }
        : item
    );
  }
  return Array.from(merged.values());
}
