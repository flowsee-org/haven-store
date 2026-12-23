'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { OrderStatus } from '@/lib/admin/order-status';

export interface LocalOrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface LocalOrder {
  orderNumber: string;
  items: LocalOrderItem[];
  totalToman: number;
  status: OrderStatus;
  createdAt: string;
  /** True while the order can still be paid or retried (server orders only). */
  canPay?: boolean;
}

export const ORDERS_STORAGE_KEY = 'haven-orders';

export function readLocalOrders(): LocalOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(ORDERS_STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as LocalOrder[]) : [];
  } catch {
    return [];
  }
}

export function writeLocalOrders(orders: LocalOrder[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
  window.dispatchEvent(new Event('haven-orders'));
}

export function addLocalOrder(order: LocalOrder): void {
  writeLocalOrders([order, ...readLocalOrders().filter((o) => o.orderNumber !== order.orderNumber)]);
}

export function markLocalOrderPaid(orderNumber: string): void {
  writeLocalOrders(
    readLocalOrders().map((order) =>
      order.orderNumber === orderNumber ? { ...order, status: 'PROCESSING' as OrderStatus } : order
    )
  );
}

/** Marks a browser-kept order as cancelled (preview mode). */
export function cancelLocalOrder(orderNumber: string): void {
  writeLocalOrders(
    readLocalOrders().map((order) =>
      order.orderNumber === orderNumber
        ? { ...order, status: 'CANCELLED' as OrderStatus, canPay: false }
        : order
    )
  );
}

/**
 * Server orders win over the browser's copy of the same order: they carry the
 * live status after an admin verifies the payment, on every device.
 */
function mergeOrders(local: LocalOrder[], server: LocalOrder[]): LocalOrder[] {
  const byNumber = new Map<string, LocalOrder>();
  for (const order of local) byNumber.set(order.orderNumber, order);
  for (const order of server) {
    const saved = byNumber.get(order.orderNumber);
    byNumber.set(order.orderNumber, {
      ...(saved ?? {}),
      ...order,
      items: order.items.length > 0 ? order.items : (saved?.items ?? []),
    });
  }
  return Array.from(byNumber.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || '')
  );
}

/**
 * Customer order history: orders kept by the browser (preview and guest
 * checkouts) merged with the signed-in account's orders from the server, so
 * payment verification updates the list without clearing the cart.
 */
export function useOrderHistory() {
  const [localOrders, setLocalOrders] = useState<LocalOrder[]>([]);
  const [serverOrders, setServerOrders] = useState<LocalOrder[]>([]);

  const refreshLocal = useCallback(() => setLocalOrders(readLocalOrders()), []);

  const refreshServer = useCallback(async () => {
    try {
      const response = await fetch('/api/account/orders', { cache: 'no-store' });
      if (!response.ok) {
        if (response.status === 401) setServerOrders([]);
        return;
      }
      const body = (await response.json().catch(() => null)) as { orders?: LocalOrder[] } | null;
      const list: LocalOrder[] = body && Array.isArray(body.orders) ? body.orders : [];
      setServerOrders(
        list.map((order) => ({
          orderNumber: order.orderNumber,
          items: (Array.isArray(order.items) ? order.items : []).map((item) => ({
            name: item.name,
            quantity: Number(item.quantity) || 0,
            unitPrice: Number(item.unitPrice) || 0,
          })),
          totalToman: Number(order.totalToman) || 0,
          status: order.status,
          createdAt: order.createdAt,
          canPay: Boolean(order.canPay),
        }))
      );
    } catch {
      /* offline: keep the history we already have */
    }
  }, []);

  const refresh = useCallback(async () => {
    refreshLocal();
    await refreshServer();
  }, [refreshLocal, refreshServer]);

  useEffect(() => {
    refreshLocal();
    void refreshServer();

    const onOrdersChanged = () => {
      refreshLocal();
      void refreshServer();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshServer();
    };

    window.addEventListener('haven-orders', onOrdersChanged);
    window.addEventListener('storage', onOrdersChanged);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('haven-orders', onOrdersChanged);
      window.removeEventListener('storage', onOrdersChanged);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshLocal, refreshServer]);

  const orders = useMemo(() => mergeOrders(localOrders, serverOrders), [localOrders, serverOrders]);

  return { orders, refresh };
}
