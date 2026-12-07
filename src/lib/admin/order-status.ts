/**
 * Shared order-status rules for the admin panel.
 *
 * The database historically stored both English codes (`PROCESSING`) and
 * Persian labels (`در حال آماده‌سازی`). This module is the single source of
 * truth for labels, tones, paid-state detection and legal transitions so the
 * API and the dashboard can never drift apart.
 */

export const CANONICAL_ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'PAYMENT_FAILED',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
] as const;

export type OrderStatus = (typeof CANONICAL_ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'در انتظار پرداخت',
  PAYMENT_FAILED: 'پرداخت ناموفق',
  PAID: 'پرداخت‌شده',
  PROCESSING: 'در حال آماده‌سازی',
  SHIPPED: 'ارسال شده',
  DELIVERED: 'تحویل شده',
  CANCELLED: 'لغو شده',
  REFUNDED: 'مرجوع شده',
};

export type OrderStatusTone = 'green' | 'amber' | 'pink' | 'blue' | 'gray' | 'red' | 'violet';

const ORDER_STATUS_TONES: Record<OrderStatus, OrderStatusTone> = {
  PENDING_PAYMENT: 'amber',
  PAYMENT_FAILED: 'red',
  PAID: 'blue',
  PROCESSING: 'amber',
  SHIPPED: 'green',
  DELIVERED: 'green',
  CANCELLED: 'gray',
  REFUNDED: 'pink',
};

const LEGACY_STATUS_MAP: Record<string, OrderStatus> = {
  PENDING: 'PENDING_PAYMENT',
  'در انتظار پرداخت': 'PENDING_PAYMENT',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
  'پرداخت ناموفق': 'PAYMENT_FAILED',
  PAID: 'PAID',
  'پرداخت‌شده': 'PAID',
  'پرداخت شده': 'PAID',
  PROCESSING: 'PROCESSING',
  'در حال آماده‌سازی': 'PROCESSING',
  'در حال آماده سازی': 'PROCESSING',
  SHIPPED: 'SHIPPED',
  'ارسال شده': 'SHIPPED',
  DELIVERED: 'DELIVERED',
  'تحویل شده': 'DELIVERED',
  CANCELLED: 'CANCELLED',
  'لغو شده': 'CANCELLED',
  REFUNDED: 'REFUNDED',
  'مرجوع شده': 'REFUNDED',
};

/** Paid statuses used for revenue, customer spend and payment reporting. */
export const PAID_ORDER_STATUSES: readonly OrderStatus[] = [
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
];

/** Raw database values that count as paid (includes legacy Persian labels). */
export const PAID_ORDER_STATUS_VALUES: readonly string[] = [
  ...PAID_ORDER_STATUSES,
  'پرداخت‌شده',
  'پرداخت شده',
  'در حال آماده‌سازی',
  'در حال آماده سازی',
  'ارسال شده',
  'تحویل شده',
];

/**
 * Legal status transitions. A status always includes itself implicitly so the
 * UI can show the current value without a spurious request.
 */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_PAYMENT: ['PAID', 'PROCESSING', 'CANCELLED'],
  PAYMENT_FAILED: ['PAID', 'PROCESSING', 'CANCELLED'],
  PAID: ['PROCESSING', 'REFUNDED'],
  PROCESSING: ['SHIPPED', 'CANCELLED', 'REFUNDED'],
  SHIPPED: ['DELIVERED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: [],
  REFUNDED: [],
};

/** Maps a stored status (English code or Persian label) to its canonical code. */
export function normalizeOrderStatus(status: string | null | undefined): OrderStatus | null {
  if (!status) return null;
  const trimmed = status.trim();
  return LEGACY_STATUS_MAP[trimmed] ?? LEGACY_STATUS_MAP[trimmed.toUpperCase()] ?? null;
}

/** Human-readable Persian label for any stored status. */
export function orderStatusLabel(status: string | null | undefined): string {
  const normalized = normalizeOrderStatus(status);
  if (normalized) return ORDER_STATUS_LABELS[normalized];
  return status?.trim() || 'نامشخص';
}

export function orderStatusTone(status: string | null | undefined): OrderStatusTone {
  const normalized = normalizeOrderStatus(status);
  return normalized ? ORDER_STATUS_TONES[normalized] : 'gray';
}

export function isPaidOrderStatus(status: string | null | undefined): boolean {
  const normalized = normalizeOrderStatus(status);
  return normalized ? PAID_ORDER_STATUSES.includes(normalized) : false;
}

/** Raw values to use in a Prisma `status: { in: [...] }` filter. */
export function statusFilterValues(status: string): string[] {
  const normalized = normalizeOrderStatus(status);
  if (!normalized) return [status];
  const legacy = Object.entries(LEGACY_STATUS_MAP)
    .filter(([, canonical]) => canonical === normalized)
    .map(([raw]) => raw);
  return Array.from(new Set([normalized, ...legacy]));
}

export function allowedNextStatuses(status: string | null | undefined): OrderStatus[] {
  const normalized = normalizeOrderStatus(status);
  if (!normalized) return [];
  return [...ALLOWED_TRANSITIONS[normalized]];
}

export function isTransitionAllowed(from: string | null | undefined, to: string | null | undefined): boolean {
  const fromStatus = normalizeOrderStatus(from);
  const toStatus = normalizeOrderStatus(to);
  if (!fromStatus || !toStatus) return false;
  if (fromStatus === toStatus) return true;
  return ALLOWED_TRANSITIONS[fromStatus].includes(toStatus);
}

/** Options for a status dropdown: the current value plus every legal next step. */
export function getStatusOptions(current: string): Array<{ value: string; label: string }> {
  const normalized = normalizeOrderStatus(current);
  const options: Array<{ value: string; label: string }> = [
    { value: current, label: orderStatusLabel(current) },
  ];

  for (const next of allowedNextStatuses(current)) {
    if (next === normalized) continue;
    options.push({ value: next, label: ORDER_STATUS_LABELS[next] });
  }

  return options;
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CARD_TO_CARD: 'کارت به کارت',
  ONLINE_GATEWAY: 'درگاه آنلاین',
  WALLET: 'کیف پول',
  COD: 'پرداخت در محل',
  MANUAL: 'ثبت دستی',
  UNKNOWN: 'نامشخص',
};

/** Payment methods are optional on legacy rows; card-to-card is the default path. */
export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return PAYMENT_METHOD_LABELS.CARD_TO_CARD;
  return PAYMENT_METHOD_LABELS[method] ?? method;
}

export const RANGE_OPTIONS = [7, 30, 90] as const;
export type RangeDays = (typeof RANGE_OPTIONS)[number];

export function parseRangeDays(raw: string | null | undefined): RangeDays {
  const parsed = Number(raw);
  return RANGE_OPTIONS.includes(parsed as RangeDays) ? (parsed as RangeDays) : 7;
}

export function rangeLabel(days: RangeDays): string {
  return `${new Intl.NumberFormat('fa-IR').format(days)} روز گذشته`;
}

export const TEHRAN_TIME_ZONE = 'Asia/Tehran';
const TEHRAN_OFFSET = '+03:30';

/** Returns the Tehran calendar day as `YYYY-MM-DD`. */
export function tehranDayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TEHRAN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function addDaysToKey(key: string, days: number): string {
  const date = new Date(`${key}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export interface DashboardRange {
  days: RangeDays;
  start: Date;
  previousStart: Date;
  dayKeys: string[];
  labels: string[];
}

/**
 * Builds exact Tehran-midnight boundaries for the selected dashboard range.
 * Iran has used a fixed +03:30 offset since 2022, so this stays stable.
 */
export function getDashboardRange(now: Date, days: RangeDays): DashboardRange {
  const todayKey = tehranDayKey(now);
  const startKey = addDaysToKey(todayKey, -(days - 1));
  const previousStartKey = addDaysToKey(startKey, -days);

  const dayKeys = Array.from({ length: days }, (_, index) => addDaysToKey(startKey, index));
  const labels = dayKeys.map((key) =>
    new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      weekday: 'short',
      timeZone: TEHRAN_TIME_ZONE,
    }).format(new Date(`${key}T12:00:00${TEHRAN_OFFSET}`))
  );

  return {
    days,
    start: new Date(`${startKey}T00:00:00${TEHRAN_OFFSET}`),
    previousStart: new Date(`${previousStartKey}T00:00:00${TEHRAN_OFFSET}`),
    dayKeys,
    labels,
  };
}
