'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/components/ui/auth-modal';
import {
  NOTIFICATION_READS_STORAGE_KEY,
  NOTIFICATIONS_EVENT,
  normalizeNotificationType,
  type NotificationDto,
} from '@/lib/notifications';
import {
  STOCK_ALERTS_EVENT,
  STOCK_ALERTS_STORAGE_KEY,
} from '@/lib/stock-alerts';
import { readLocalOrders } from '@/lib/client/orders';
import { readLocalStockAlerts } from '@/lib/client/stock-alerts';

interface NotificationsState {
  notifications: NotificationDto[];
  unreadCount: number;
  preview: boolean;
  loading: boolean;
  ready: boolean;
  error: string | null;
}

const INITIAL_STATE: NotificationsState = {
  notifications: [],
  unreadCount: 0,
  preview: false,
  loading: false,
  ready: false,
  error: null,
};

let currentState: NotificationsState = INITIAL_STATE;
let activePhone: string | null = null;
let loadVersion = 0;
const listeners = new Set<(state: NotificationsState) => void>();

function publish(next: NotificationsState) {
  currentState = next;
  for (const listener of listeners) listener(currentState);
}

function unreadCountOf(list: NotificationDto[]): number {
  return list.filter((item) => !item.read).length;
}

/* ------------------------------------------------------------------ */
/* Preview mode: derive notifications from this browser's local orders */
/* and "notify me" requests.                                           */
/* ------------------------------------------------------------------ */

const LOCAL_ORDER_COPY: Record<string, { title: string; body: (orderNumber: string) => string }> = {
  PENDING_PAYMENT: {
    title: 'سفارش ثبت شد',
    body: (orderNumber) => `سفارش ${orderNumber} ثبت شد و در انتظار پرداخت است.`,
  },
  PAID: {
    title: 'پرداخت سفارش تأیید شد',
    body: (orderNumber) => `سفارش ${orderNumber} پرداخت شد و به‌زودی آماده می‌شود.`,
  },
  PROCESSING: {
    title: 'سفارش در حال آماده‌سازی است',
    body: (orderNumber) => `سفارش ${orderNumber} برای آماده‌سازی و ارسال ثبت شد.`,
  },
  SHIPPED: {
    title: 'سفارش ارسال شد',
    body: (orderNumber) => `سفارش ${orderNumber} به پست تحویل شد.`,
  },
  DELIVERED: {
    title: 'سفارش تحویل شد',
    body: (orderNumber) => `سفارش ${orderNumber} به دستت رسید.`,
  },
  CANCELLED: {
    title: 'سفارش لغو شد',
    body: (orderNumber) => `سفارش ${orderNumber} لغو شد.`,
  },
  REFUNDED: {
    title: 'مبلغ سفارش برگشت داده شد',
    body: (orderNumber) => `مبلغ سفارش ${orderNumber} به تو برگشت.`,
  },
  PAYMENT_FAILED: {
    title: 'پرداخت سفارش ناموفق بود',
    body: (orderNumber) => `برای تکمیل سفارش ${orderNumber} دوباره تلاش کن.`,
  },
};

function validIso(value: unknown): string {
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return value;
  return new Date(0).toISOString();
}

function readLocalReadIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(NOTIFICATION_READS_STORAGE_KEY) ?? '[]'
    );
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveLocalReadIds(ids: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIFICATION_READS_STORAGE_KEY, JSON.stringify([...ids]));
  } catch {
    /* storage can be full or blocked */
  }
  window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
}

function buildLocalNotifications(): NotificationDto[] {
  const readIds = readLocalReadIds();
  const list: NotificationDto[] = [];

  for (const order of readLocalOrders()) {
    const copy = LOCAL_ORDER_COPY[order.status];
    if (!copy) continue;
    const id = `local-order-${order.orderNumber}-${order.status}`;
    list.push({
      id,
      type: 'ORDER_STATUS',
      title: copy.title,
      body: copy.body(order.orderNumber),
      href: `/payment/${encodeURIComponent(order.orderNumber)}`,
      read: readIds.has(id),
      readAt: null,
      createdAt: validIso(order.createdAt),
    });
  }

  for (const alert of readLocalStockAlerts()) {
    if (!alert.notified) continue;
    const id = `local-stock-${alert.id}`;
    list.push({
      id,
      type: 'STOCK_ALERT',
      title: `سایز ${alert.size} دوباره موجود شد`,
      body: `سایز ${alert.size} از «${alert.productTitle}» دوباره قابل خرید است.`,
      href: `/products/${encodeURIComponent(alert.productSlug)}`,
      read: readIds.has(id),
      readAt: null,
      createdAt: validIso(alert.notifiedAt ?? alert.createdAt),
    });
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function normalizeServerNotifications(value: unknown): NotificationDto[] {
  if (!Array.isArray(value)) return [];
  const list: NotificationDto[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const id = typeof row.id === 'string' ? row.id : '';
    if (!id) continue;
    const read = Boolean(row.read);
    list.push({
      id,
      type: normalizeNotificationType(row.type),
      title: String(row.title ?? ''),
      body: String(row.body ?? ''),
      href: typeof row.href === 'string' && row.href ? row.href : null,
      read,
      readAt: typeof row.readAt === 'string' ? row.readAt : null,
      createdAt: validIso(row.createdAt),
    });
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

async function refreshNotifications(): Promise<void> {
  const phone = activePhone;
  const version = ++loadVersion;

  if (!phone) {
    publish({ ...INITIAL_STATE, ready: true });
    return;
  }

  publish({ ...currentState, loading: true, error: null });

  try {
    const response = await fetch('/api/account/notifications', {
      cache: 'no-store',
    });
    if (version !== loadVersion) return;
    if (response.status === 401) {
      publish({ ...INITIAL_STATE, ready: true });
      return;
    }
    const body = await response.json().catch(() => ({}));
    if (version !== loadVersion) return;
    if (!response.ok) {
      throw new Error(body.error ?? 'دریافت اعلان‌ها انجام نشد. دوباره تلاش کن.');
    }

    if (body.preview) {
      const local = buildLocalNotifications();
      publish({
        notifications: local,
        unreadCount: unreadCountOf(local),
        preview: true,
        loading: false,
        ready: true,
        error: null,
      });
      return;
    }

    const notifications = normalizeServerNotifications(body.notifications);
    publish({
      notifications,
      unreadCount:
        typeof body.unreadCount === 'number' ? body.unreadCount : unreadCountOf(notifications),
      preview: false,
      loading: false,
      ready: true,
      error: null,
    });
  } catch (err) {
    if (version !== loadVersion) return;
    publish({
      ...currentState,
      loading: false,
      ready: true,
      error: err instanceof Error ? err.message : 'دریافت اعلان‌ها انجام نشد. دوباره تلاش کن.',
    });
  }
}

async function markNotificationRead(id: string): Promise<void> {
  const target = currentState.notifications.find((item) => item.id === id);
  if (!target || target.read) return;

  if (currentState.preview) {
    const ids = readLocalReadIds();
    ids.add(id);
    saveLocalReadIds(ids);
    return;
  }

  const phone = activePhone;
  if (!phone) return;
  const now = new Date().toISOString();
  const optimistic = currentState.notifications.map((item) =>
    item.id === id ? { ...item, read: true, readAt: now } : item
  );
  publish({
    ...currentState,
    notifications: optimistic,
    unreadCount: unreadCountOf(optimistic),
  });

  try {
    const response = await fetch('/api/account/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!response.ok) throw new Error('read failed');
    const body = await response.json().catch(() => ({}));
    if (phone === activePhone && typeof body.unreadCount === 'number') {
      publish({ ...currentState, unreadCount: body.unreadCount });
    }
  } catch {
    if (phone === activePhone) await refreshNotifications();
  }
}

async function markAllNotificationsRead(): Promise<void> {
  const unread = currentState.notifications.filter((item) => !item.read);
  if (unread.length === 0) return;

  if (currentState.preview) {
    const ids = readLocalReadIds();
    for (const item of unread) ids.add(item.id);
    saveLocalReadIds(ids);
    return;
  }

  const phone = activePhone;
  if (!phone) return;
  const now = new Date().toISOString();
  const optimistic = currentState.notifications.map((item) =>
    item.read ? item : { ...item, read: true, readAt: now }
  );
  publish({
    ...currentState,
    notifications: optimistic,
    unreadCount: 0,
  });

  try {
    const response = await fetch('/api/account/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ all: true }),
    });
    if (!response.ok) throw new Error('read all failed');
    const body = await response.json().catch(() => ({}));
    if (phone === activePhone && typeof body.unreadCount === 'number') {
      publish({ ...currentState, unreadCount: body.unreadCount });
    }
  } catch {
    if (phone === activePhone) await refreshNotifications();
  }
}

/**
 * Shared notification store for the header bell and the notifications page.
 * When the database is unavailable it builds the list from this browser's
 * local orders and stock-alert requests instead.
 */
export function useNotifications() {
  const { user, loading: sessionLoading } = useSession();
  const [state, setState] = useState<NotificationsState>(currentState);

  useEffect(() => {
    const listener = (next: NotificationsState) => setState(next);
    listeners.add(listener);
    setState(currentState);

    const rebuildLocal = () => {
      if (!currentState.preview || !activePhone) return;
      const local = buildLocalNotifications();
      publish({
        ...currentState,
        notifications: local,
        unreadCount: unreadCountOf(local),
      });
    };

    const onStorage = (event: StorageEvent) => {
      if (
        event.key === 'haven-orders' ||
        event.key === STOCK_ALERTS_STORAGE_KEY ||
        event.key === NOTIFICATION_READS_STORAGE_KEY
      ) {
        rebuildLocal();
      }
    };

    window.addEventListener(NOTIFICATIONS_EVENT, rebuildLocal);
    window.addEventListener('haven-orders', rebuildLocal);
    window.addEventListener(STOCK_ALERTS_EVENT, rebuildLocal);
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener(NOTIFICATIONS_EVENT, rebuildLocal);
      window.removeEventListener('haven-orders', rebuildLocal);
      window.removeEventListener(STOCK_ALERTS_EVENT, rebuildLocal);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  useEffect(() => {
    if (sessionLoading) return;
    const phone = user?.phone ?? null;
    if (activePhone !== phone) {
      activePhone = phone;
      void refreshNotifications();
      return;
    }
    // Opening the notifications page (hook mounts again) refreshes the list,
    // unless the header hook has just started the same request.
    if (phone && !currentState.loading) {
      void refreshNotifications();
    }
  }, [user?.phone, sessionLoading]);

  const refresh = useCallback(() => refreshNotifications(), []);

  return {
    ...state,
    refresh,
    markRead: markNotificationRead,
    markAllRead: markAllNotificationsRead,
  };
}
