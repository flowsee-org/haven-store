'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  Clock3,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Sparkles,
} from '@/components/ui/hugeicons';
import type { TabId } from '@/components/admin/types';
import { Spinner } from '@/components/admin/admin-primitives';
import { formatNumber, formatTime } from '@/lib/admin/format';
import { Button as VibeButton } from '@/components/ui/button';

const TAB_TITLES: Record<TabId, string> = {
  overview: 'داشبورد',
  orders: 'سفارش‌ها',
  products: 'محصولات',
  customers: 'مشتریان',
  payments: 'پرداخت‌ها',
  discounts: 'کدهای تخفیف',
};

export function AdminTopbar({
  tab,
  username,
  refreshing,
  lastUpdated,
  pendingOrders,
  lowStockCount,
  onMenu,
  onRefresh,
  onOpenSearch,
  onNavigate,
  onOpenHelp,
  onOpenTheme,
  onRequestLogout,
}: {
  tab: TabId;
  username: string;
  refreshing: boolean;
  lastUpdated: Date | null;
  pendingOrders: number;
  lowStockCount: number;
  onMenu: () => void;
  onRefresh: () => void;
  onOpenSearch: () => void;
  onNavigate: (tab: TabId) => void;
  onOpenHelp: () => void;
  onOpenTheme: () => void;
  onRequestLogout: () => void;
}) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const hasNotifications = pendingOrders > 0 || lowStockCount > 0;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const closeMenus = () => {
    setNotificationsOpen(false);
    setProfileOpen(false);
  };

  return (
    <header className="admin-topbar">
      <VibeButton variant="ghost" size="icon" type="button" className="admin-mobile-menu" aria-label="باز کردن فهرست" onClick={onMenu}>
        <Menu size={20} />
      </VibeButton>

      <div className="admin-breadcrumb">
        پنل مدیریت <span>/</span> <strong>{TAB_TITLES[tab]}</strong>
      </div>

      <div className="admin-top-actions">
        {lastUpdated && (
          <span className="admin-last-updated" title="آخرین به‌روزرسانی">
            <CheckCircle2 size={13} aria-hidden="true" />
            {formatTime(lastUpdated)}
          </span>
        )}

        <VibeButton variant="ghost" type="button" className="admin-search-trigger" onClick={onOpenSearch} aria-label="جستجوی سراسری">
          <Search size={17} aria-hidden="true" />
          <span>جستجو در پنل…</span>
          <kbd>Ctrl K</kbd>
        </VibeButton>

        <VibeButton
          variant="ghost"
          size="icon"
          type="button"
          className={`admin-top-icon ${refreshing ? 'is-busy' : ''}`}
          aria-label="به‌روزرسانی اطلاعات"
          title="به‌روزرسانی"
          onClick={onRefresh}
          disabled={refreshing}
        >
          {refreshing ? <Spinner size={16} /> : <RefreshCw size={17} />}
        </VibeButton>

        <div className="admin-popover-anchor">
          <VibeButton
            variant="ghost"
            size="icon"
            type="button"
            className="admin-top-icon"
            aria-label="اعلان‌ها"
            aria-expanded={notificationsOpen}
            onClick={() => {
              setProfileOpen(false);
              setNotificationsOpen((value) => !value);
            }}
          >
            <Bell size={18} />
            {hasNotifications && <i className="admin-bell-dot" aria-hidden="true" />}
          </VibeButton>
          {notificationsOpen && (
            <>
              <button type="button" className="admin-popover-backdrop" onClick={closeMenus} aria-label="بستن اعلان‌ها" />
              <div className="admin-popover admin-notif-popover" role="dialog" aria-label="اعلان‌ها">
                <div className="admin-popover-head">
                  <strong>اعلان‌های فروشگاه</strong>
                  <span>{hasNotifications ? 'نیازمند بررسی' : 'همه‌چیز مرتب است'}</span>
                </div>
                {pendingOrders > 0 && (
                  <VibeButton
                    variant="ghost"
                    type="button"
                    className="admin-notif-item h-auto"
                    onClick={() => {
                      closeMenus();
                      onNavigate('orders');
                    }}
                  >
                    <span className="admin-notif-icon amber">
                      <Clock3 size={16} />
                    </span>
                    <span>
                      <strong>{formatNumber(pendingOrders)} سفارش در انتظار پرداخت</strong>
                      <small>برای بررسی و تغییر وضعیت، روی سفارش‌ها بزن.</small>
                    </span>
                  </VibeButton>
                )}
                {lowStockCount > 0 && (
                  <VibeButton
                    variant="ghost"
                    type="button"
                    className="admin-notif-item h-auto"
                    onClick={() => {
                      closeMenus();
                      onNavigate('products');
                    }}
                  >
                    <span className="admin-notif-icon pink">
                      <AlertTriangle size={16} />
                    </span>
                    <span>
                      <strong>{formatNumber(lowStockCount)} تنوع کم‌موجود</strong>
                      <small>موجودی این تنوع‌ها ۵ عدد یا کمتر است.</small>
                    </span>
                  </VibeButton>
                )}
                {!hasNotifications && (
                  <div className="admin-notif-empty">
                    <CheckCircle2 size={20} />
                    <span>اعلان جدیدی وجود ندارد.</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="admin-popover-anchor">
          <VibeButton
            variant="ghost"
            type="button"
            className="admin-profile-button"
            aria-label="حساب مدیر"
            aria-expanded={profileOpen}
            onClick={() => {
              setNotificationsOpen(false);
              setProfileOpen((value) => !value);
            }}
          >
            <span className="profile-avatar" aria-hidden="true">
              ه
            </span>
            <span className="admin-profile-copy">
              <strong>مدیر هاون</strong>
              <small>{username || 'مدیر فروشگاه'}</small>
            </span>
            <ChevronDown size={14} aria-hidden="true" />
          </VibeButton>
          {profileOpen && (
            <>
              <button type="button" className="admin-popover-backdrop" onClick={closeMenus} aria-label="بستن منو" />
              <div className="admin-popover admin-profile-popover" role="menu">
                <div className="admin-profile-popover-head">
                  <span className="profile-avatar" aria-hidden="true">
                    ه
                  </span>
                  <span>
                    <strong>مدیر هاون</strong>
                    <small>{username || 'مدیر فروشگاه'}</small>
                  </span>
                </div>
                <VibeButton
                  variant="ghost"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenus();
                    onOpenTheme();
                  }}
                >
                  <Sparkles size={16} /> قالب و رنگ فروشگاه
                </VibeButton>
                <VibeButton
                  variant="ghost"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenus();
                    onOpenHelp();
                  }}
                >
                  <CircleHelp size={16} /> راهنمای پنل
                </VibeButton>
                <Link href="/" role="menuitem" onClick={closeMenus}>
                  <Menu size={16} /> بازگشت به فروشگاه
                </Link>
                <VibeButton
                  variant="ghost"
                  type="button"
                  role="menuitem"
                  className="danger"
                  onClick={() => {
                    closeMenus();
                    onRequestLogout();
                  }}
                >
                  <LogOut size={16} /> خروج از حساب
                </VibeButton>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
