'use client';

import {
  STOCK_ALERTS_EVENT,
  STOCK_ALERTS_STORAGE_KEY,
  type StockAlertDto,
} from '@/lib/stock-alerts';

/* ------------------------------------------------------------------ */
/* Browser fallback for "notify me" requests when no database is       */
/* configured (preview mode). The same shape as the API DTO is kept so */
/* the admin products panel can manage both sources identically.       */
/* ------------------------------------------------------------------ */

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `local-${crypto.randomUUID()}`;
  }
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeAlert(value: unknown): StockAlertDto | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  const phone = String(item.phone ?? '').trim();
  const size = String(item.size ?? '').trim();
  const productSlug = String(item.productSlug ?? item.productId ?? '').trim();
  if (!phone || !size || !productSlug) return null;
  const notifiedAt = typeof item.notifiedAt === 'string' ? item.notifiedAt : null;
  const notified = Boolean(item.notified) || Boolean(notifiedAt);
  return {
    id: typeof item.id === 'string' && item.id ? item.id : makeId(),
    productId: String(item.productId ?? productSlug),
    productSlug,
    productTitle: String(item.productTitle ?? productSlug),
    size,
    colorName: item.colorName ? String(item.colorName) : null,
    phone,
    accountPhone: item.accountPhone ? String(item.accountPhone) : null,
    notified,
    notifiedAt,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt
        ? item.createdAt
        : new Date().toISOString(),
  };
}

function normalizeAlerts(value: unknown): StockAlertDto[] {
  if (!Array.isArray(value)) return [];
  const alerts: StockAlertDto[] = [];
  for (const item of value) {
    const alert = normalizeAlert(item);
    if (alert) alerts.push(alert);
  }
  return alerts;
}

export function readLocalStockAlerts(): StockAlertDto[] {
  if (typeof window === 'undefined') return [];
  try {
    return normalizeAlerts(JSON.parse(window.localStorage.getItem(STOCK_ALERTS_STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function writeLocalStockAlerts(alerts: StockAlertDto[]): StockAlertDto[] {
  const normalized = normalizeAlerts(alerts);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STOCK_ALERTS_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* storage can be full or blocked */
    }
    window.dispatchEvent(new Event(STOCK_ALERTS_EVENT));
  }
  return normalized;
}

/** Saves a request in the browser, keeping one row per product, size and phone. */
export function addLocalStockAlert(input: {
  productId: string;
  productSlug: string;
  productTitle: string;
  size: string;
  colorName: string | null;
  phone: string;
  accountPhone: string | null;
}): StockAlertDto {
  const current = readLocalStockAlerts();
  const existing = current.find(
    (alert) =>
      alert.productSlug === input.productSlug &&
      alert.size === input.size &&
      alert.phone === input.phone
  );
  const next: StockAlertDto = existing
    ? {
        ...existing,
        productId: input.productId,
        productTitle: input.productTitle,
        colorName: input.colorName,
        accountPhone: input.accountPhone ?? existing.accountPhone,
        notified: false,
        notifiedAt: null,
      }
    : {
        id: makeId(),
        productId: input.productId,
        productSlug: input.productSlug,
        productTitle: input.productTitle,
        size: input.size,
        colorName: input.colorName,
        phone: input.phone,
        accountPhone: input.accountPhone,
        notified: false,
        notifiedAt: null,
        createdAt: new Date().toISOString(),
      };

  writeLocalStockAlerts(
    existing ? current.map((alert) => (alert.id === existing.id ? next : alert)) : [next, ...current]
  );
  return next;
}

export function setLocalStockAlertNotified(id: string, notified: boolean): StockAlertDto[] {
  const now = new Date().toISOString();
  const current = readLocalStockAlerts().map((alert) =>
    alert.id === id
      ? { ...alert, notified, notifiedAt: notified ? now : null }
      : alert
  );
  return writeLocalStockAlerts(current);
}

export function removeLocalStockAlert(id: string): StockAlertDto[] {
  return writeLocalStockAlerts(readLocalStockAlerts().filter((alert) => alert.id !== id));
}
