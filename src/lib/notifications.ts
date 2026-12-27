/** Shared shape and constants for customer account notifications. */
export const NOTIFICATION_TYPES = ['ORDER_STATUS', 'TRACKING', 'STOCK_ALERT'] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationDto {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  href: string | null;
  read: boolean;
  readAt: string | null;
  createdAt: string;
}

export const NOTIFICATIONS_EVENT = 'haven-notifications-changed';
export const NOTIFICATION_READS_STORAGE_KEY = 'haven-notification-reads';

export function normalizeNotificationType(value: unknown): NotificationType {
  return NOTIFICATION_TYPES.includes(value as NotificationType)
    ? (value as NotificationType)
    : 'ORDER_STATUS';
}
