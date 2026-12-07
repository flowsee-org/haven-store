'use client';

import { useCallback, useEffect, useState } from 'react';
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

/** Reactive view of locally stored orders (mirrors the cart/favorites hooks). */
export function useOrderHistory() {
  const [orders, setOrders] = useState<LocalOrder[]>([]);

  const refresh = useCallback(() => setOrders(readLocalOrders()), []);

  useEffect(() => {
    refresh();
    window.addEventListener('haven-orders', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('haven-orders', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [refresh]);

  return { orders, refresh };
}
