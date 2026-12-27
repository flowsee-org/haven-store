import { orderStatusLabel } from '@/lib/admin/order-status';

interface OrderNotificationTarget {
  orderNumber: string;
  customerPhone: string;
  accountPhone?: string | null;
}

interface StockAlertNotificationTarget {
  size: string;
  phone: string;
  accountPhone?: string | null;
}

export interface NotificationCreateData {
  accountPhone: string;
  type: 'ORDER_STATUS' | 'TRACKING' | 'STOCK_ALERT';
  title: string;
  body: string;
  href: string;
  orderNumber?: string;
  productSlug?: string;
}

/** Uses the signed-in account phone when present, otherwise the order/request phone. */
export function notificationPhone(input: {
  accountPhone?: string | null;
  phone?: string | null;
}): string | null {
  const value = (input.accountPhone ?? '').trim() || (input.phone ?? '').trim();
  return value || null;
}

export function buildOrderStatusNotification(
  order: OrderNotificationTarget,
  status: string
): NotificationCreateData | null {
  const accountPhone = notificationPhone({
    accountPhone: order.accountPhone,
    phone: order.customerPhone,
  });
  if (!accountPhone) return null;
  return {
    accountPhone,
    type: 'ORDER_STATUS',
    title: 'وضعیت سفارش تغییر کرد',
    body: `سفارش ${order.orderNumber} اکنون «${orderStatusLabel(status)}» است.`,
    href: `/payment/${encodeURIComponent(order.orderNumber)}`,
    orderNumber: order.orderNumber,
  };
}

export function buildTrackingNotification(
  order: OrderNotificationTarget,
  carrier?: string | null
): NotificationCreateData | null {
  const accountPhone = notificationPhone({
    accountPhone: order.accountPhone,
    phone: order.customerPhone,
  });
  if (!accountPhone) return null;
  const carrierText = carrier?.trim() ? ` از ${carrier.trim()}` : '';
  return {
    accountPhone,
    type: 'TRACKING',
    title: 'کد رهگیری سفارش ثبت شد',
    body: `کد رهگیری سفارش ${order.orderNumber}${carrierText} ثبت شد.`,
    href: `/payment/${encodeURIComponent(order.orderNumber)}`,
    orderNumber: order.orderNumber,
  };
}

export function buildStockAlertNotification(
  alert: StockAlertNotificationTarget,
  product: { slug: string; title: string }
): NotificationCreateData | null {
  const accountPhone = notificationPhone({
    accountPhone: alert.accountPhone,
    phone: alert.phone,
  });
  if (!accountPhone) return null;
  return {
    accountPhone,
    type: 'STOCK_ALERT',
    title: `سایز ${alert.size} دوباره موجود شد`,
    body: `سایز ${alert.size} از «${product.title}» دوباره قابل خرید است.`,
    href: `/products/${encodeURIComponent(product.slug)}`,
    productSlug: product.slug,
  };
}
