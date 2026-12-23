import type { Prisma } from '@prisma/client';

export interface RestockItem {
  productId: string;
  variantId?: string | null;
  size: string;
  colorName: string;
  quantity: number;
}

/**
 * Returns reserved stock to the shelf when an order is cancelled or refunded.
 * Prefers the exact variant recorded at checkout; legacy rows (written before
 * variant ids were stored) fall back to matching product, size and colour name.
 */
export async function restoreOrderStock(
  tx: Prisma.TransactionClient,
  items: RestockItem[]
): Promise<void> {
  for (const item of items) {
    if (item.variantId) {
      const updated = await tx.productVariant.updateMany({
        where: { id: item.variantId },
        data: { stock: { increment: item.quantity } },
      });
      if (updated.count === 1) continue;
    }

    const variant = await tx.productVariant.findFirst({
      where: {
        productId: item.productId,
        size: item.size,
        colorName: item.colorName,
      },
      select: { id: true },
    });
    if (variant) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { stock: { increment: item.quantity } },
      });
    }
  }
}
