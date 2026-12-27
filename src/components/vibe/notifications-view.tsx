'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Check,
  CheckCircle2,
  Loader2,
  Package,
  RefreshCw,
  Truck,
} from '@/components/ui/hugeicons';
import { useAuthModal, useSession } from '@/components/ui/auth-modal';
import { Button as VibeButton } from '@/components/ui/button';
import { useNotifications } from '@/lib/client/notifications';
import { formatDateTime } from '@/lib/admin/format';
import { toPersianDigits } from '@/lib/iranian/currency';
import type { NotificationDto, NotificationType } from '@/lib/notifications';

function typeTone(type: NotificationType): 'wine' | 'green' {
  return type === 'ORDER_STATUS' ? 'wine' : 'green';
}

function TypeIcon({ type }: { type: NotificationType }) {
  if (type === 'TRACKING') return <Truck size={19} aria-hidden="true" />;
  if (type === 'STOCK_ALERT') return <Bell size={19} aria-hidden="true" />;
  return <Package size={19} aria-hidden="true" />;
}

function NotificationLinkLabel({ type }: { type: NotificationType }) {
  return <>{type === 'STOCK_ALERT' ? 'مشاهده محصول' : 'مشاهده سفارش'}</>;
}

function NotificationCard({
  notification,
  onMarkRead,
}: {
  notification: NotificationDto;
  onMarkRead: (id: string) => void | Promise<void>;
}) {
  return (
    <li
      className={`vk-notif-card${notification.read ? ' is-read' : ' is-unread'}`}
    >
      {!notification.read ? <span className="vk-notif-dot" aria-hidden="true" /> : null}
      <span className={`vk-notif-type is-${typeTone(notification.type)}`}>
        <TypeIcon type={notification.type} />
      </span>
      <div className="vk-notif-card-body">
        <div className="vk-notif-card-top">
          <h2>{notification.title}</h2>
          <time dateTime={notification.createdAt}>{formatDateTime(notification.createdAt)}</time>
        </div>
        <p>{notification.body}</p>
        <div className="vk-notif-card-actions">
          {notification.href ? (
            <Link
              href={notification.href}
              className="vk-notif-open"
              onClick={() => {
                if (!notification.read) void onMarkRead(notification.id);
              }}
            >
              <NotificationLinkLabel type={notification.type} />
              <ArrowLeft size={14} aria-hidden="true" />
            </Link>
          ) : null}
          {notification.read ? (
            <span className="vk-notif-read-state">
              <CheckCircle2 size={13} aria-hidden="true" /> خوانده‌شده
            </span>
          ) : (
            <button
              type="button"
              className="vk-notif-read-btn"
              onClick={() => void onMarkRead(notification.id)}
            >
              <Check size={13} aria-hidden="true" /> خوانده شد
            </button>
          )}
        </div>
      </div>
    </li>
  );
}

/** Customer account notification center (VibeKit design). */
export function NotificationsView() {
  const { user, loading: sessionLoading } = useSession();
  const { openAuth } = useAuthModal();
  const {
    notifications,
    unreadCount,
    loading,
    ready,
    error,
    refresh,
    markRead,
    markAllRead,
  } = useNotifications();
  const [markingAll, setMarkingAll] = useState(false);

  const handleMarkAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllRead();
    } finally {
      setMarkingAll(false);
    }
  };

  if (sessionLoading) {
    return (
      <main id="main" className="section-shell vk-notif-page" aria-busy="true">
        <NotificationsSkeleton />
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main" className="section-shell auth-page">
        <div className="auth-card">
          <span className="auth-icon">
            <Bell size={23} aria-hidden="true" />
          </span>
          <span className="eyebrow">اعلان‌های هاون</span>
          <h2>برای دیدن اعلان‌ها وارد حساب شو</h2>
          <p>
            خبر سفارش‌ها، کد رهگیری و موجود شدن سایزها برای حساب تو همین‌جا نگه
            داشته می‌شود.
          </p>
          <VibeButton
            variant="default"
            className="primary-button"
            type="button"
            onClick={() => openAuth('login')}
          >
            ورود به حساب
            <ArrowLeft size={16} aria-hidden="true" />
          </VibeButton>
          <Link className="auth-back" href="/products">
            بازگشت به فروشگاه
          </Link>
        </div>
      </main>
    );
  }

  const waitingForFirstLoad = Boolean(user) && (loading || !ready);

  return (
    <main id="main" className="section-shell vk-notif-page">
      <header className="vk-notif-header">
        <div className="vk-notif-header-copy">
          <span className="vk-notif-header-icon" aria-hidden="true">
            <Bell size={21} />
          </span>
          <div>
            <span className="vk-kicker">حساب هاون</span>
            <h1>اعلان‌ها</h1>
            <p>خبر سفارش‌ها، کد رهگیری و موجود شدن سایزها همین‌جاست.</p>
          </div>
        </div>
        <div className="vk-notif-header-side">
          <span className={`vk-notif-count${unreadCount > 0 ? ' has-unread' : ''}`}>
            {unreadCount > 0
              ? `${toPersianDigits(unreadCount)} خوانده‌نشده`
              : 'همه خوانده شده'}
          </span>
          <button
            type="button"
            className="vk-pill vk-pill--solid vk-notif-read-all"
            onClick={() => void handleMarkAll()}
            disabled={unreadCount === 0 || markingAll}
            aria-busy={markingAll}
          >
            {markingAll ? (
              <Loader2 size={15} className="vk-notif-spin" aria-hidden="true" />
            ) : (
              <CheckCircle2 size={15} aria-hidden="true" />
            )}
            خواندن همه
          </button>
        </div>
      </header>

      {waitingForFirstLoad ? (
        <NotificationsSkeleton />
      ) : error && notifications.length === 0 ? (
        <section className="vk-notif-empty is-error" role="alert">
          <span className="vk-notif-empty-icon" aria-hidden="true">
            <AlertCircle size={26} />
          </span>
          <h2>اعلان‌ها دریافت نشدند</h2>
          <p>{error}</p>
          <button
            type="button"
            className="vk-pill vk-pill--solid"
            onClick={() => void refresh()}
          >
            <RefreshCw size={14} aria-hidden="true" /> تلاش دوباره
          </button>
        </section>
      ) : notifications.length === 0 ? (
        <section className="vk-notif-empty">
          <span className="vk-notif-empty-icon" aria-hidden="true">
            <Bell size={26} />
          </span>
          <h2>هنوز اعلانی نداری</h2>
          <p>
            وقتی وضعیت سفارش عوض شود، کد رهگیری ثبت شود یا سایز ناموجودی دوباره
            موجود شود، خبرش همین‌جا می‌آید.
          </p>
        </section>
      ) : (
        <>
          {error ? (
            <div className="vk-notif-inline-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{error}</span>
              <button type="button" onClick={() => void refresh()}>
                تلاش دوباره
              </button>
            </div>
          ) : null}
          <ul className="vk-notif-list" aria-live="polite">
            {notifications.map((item) => (
              <NotificationCard key={item.id} notification={item} onMarkRead={markRead} />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function NotificationsSkeleton() {
  return (
    <div className="vk-notif-skeleton-wrap" aria-busy="true" aria-label="در حال دریافت اعلان‌ها">
      <ul className="vk-notif-list">
        {[0, 1, 2].map((index) => (
          <li key={index} className="vk-notif-card vk-notif-skeleton-card">
            <span className="vk-notif-skeleton-dot" />
            <div className="vk-notif-skeleton-copy">
              <span className="vk-notif-skeleton-line medium" />
              <span className="vk-notif-skeleton-line long" />
              <span className="vk-notif-skeleton-line short" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
