import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { statusFilterValues } from '@/lib/admin/order-status';
import { restoreOrderStock } from '@/lib/orders/restock';
import { releaseDiscountUse } from '@/lib/orders/discount-use';
import { buildOrderStatusNotification } from '@/lib/notifications-server';

/**
 * Cancels card-to-card orders whose payment deadline has passed and no receipt
 * has been uploaded yet, returning their reserved stock to the shelf.
 * Safe to call repeatedly: only orders still waiting for payment match.
 */
export async function cancelExpiredOrders(): Promise<string[]> {
  const now = new Date();

  const expiredOrders = await prisma.order.findMany({
    where: {
      paymentMethod: 'CARD_TO_CARD',
      status: { in: statusFilterValues('PENDING_PAYMENT') },
      paymentExpiredAt: { lt: now },
      // A receipt already uploaded is waiting for an admin, not expired.
      receiptUrl: null,
    },
    include: { items: true },
    take: 100,
  });

  if (expiredOrders.length === 0) return [];

  const cancelled = await prisma.$transaction(async (tx) => {
    const numbers: string[] = [];
    for (const order of expiredOrders) {
      await restoreOrderStock(tx, order.items);
      await releaseDiscountUse(tx, order.discountCode);
      await tx.order.update({
        where: { orderNumber: order.orderNumber },
        data: { status: 'CANCELLED' },
      });
      const notification = buildOrderStatusNotification(order, 'CANCELLED');
      if (notification) await tx.notification.create({ data: notification });
      numbers.push(order.orderNumber);
    }
    return numbers;
  });

  // Restocked items show as available again on the cached product pages.
  try {
    revalidatePath('/');
    revalidatePath('/products');
    revalidatePath('/products/[slug]', 'page');
  } catch (error) {
    console.error('Storefront revalidation failed:', error);
  }

  return cancelled;
}
