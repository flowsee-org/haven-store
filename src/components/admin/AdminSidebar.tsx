'use client';

import Link from 'next/link';
import {
  ArrowDownLeft,
  CircleHelp,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  Percent,
  Settings2,
  ShoppingCart,
  Sparkles,
  Store,
  Users,
  X,
} from '@/components/ui/hugeicons';
import type { TabId } from '@/components/admin/types';
import { formatNumber } from '@/lib/admin/format';
import { Button as VibeButton } from '@/components/ui/button';

const MENU: Array<{ id: TabId; title: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', title: 'داشبورد', icon: LayoutDashboard },
  { id: 'orders', title: 'سفارش‌ها', icon: ShoppingCart },
  { id: 'products', title: 'محصولات', icon: Package },
  { id: 'customers', title: 'مشتریان', icon: Users },
  { id: 'payments', title: 'پرداخت‌ها', icon: CreditCard },
  { id: 'discounts', title: 'کدهای تخفیف', icon: Percent },
];

export function AdminSidebar({
  tab,
  onTabChange,
  username,
  pendingOrders,
  lowStockCount,
  open,
  onClose,
  onOpenHelp,
  onOpenTheme,
  onLogout,
}: {
  tab: TabId;
  onTabChange: (tab: TabId) => void;
  username: string;
  pendingOrders: number;
  lowStockCount: number;
  open: boolean;
  onClose: () => void;
  onOpenHelp: () => void;
  onOpenTheme: () => void;
  onLogout: () => void;
}) {
  const badges: Partial<Record<TabId, number>> = {
    orders: pendingOrders,
    products: lowStockCount,
  };

  return (
    <>
      <div
        className={`admin-sidebar-overlay ${open ? 'open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={`admin-sidebar ${open ? 'open' : ''}`} aria-label="فهرست مدیریت">
        <VibeButton variant="ghost" size="icon" type="button" className="admin-sidebar-close" onClick={onClose} aria-label="بستن فهرست">
          <X size={19} />
        </VibeButton>

        <Link href="/" className="admin-brand" aria-label="بازگشت به فروشگاه هاون">
          <span className="admin-brand-icon" aria-hidden="true">
            h
          </span>
          <span>
            هاون
            <small>پنل فروشگاه</small>
          </span>
        </Link>

        <Link href="/" className="admin-store-switch" title="مشاهده فروشگاه">
          <span className="store-avatar" aria-hidden="true">
            H
          </span>
          <span>
            فروشگاه هاون
            <small dir="ltr">havenwear.ir</small>
          </span>
          <Store size={15} aria-hidden="true" />
        </Link>

        <p className="admin-overline">مدیریت فروشگاه</p>
        <nav className="admin-menu">
          {MENU.map(({ id, title, icon: Icon }) => {
            const badge = badges[id] ?? 0;
            return (
              <VibeButton
                variant="ghost"
                type="button"
                key={id}
                className={tab === id ? 'active' : ''}
                onClick={() => onTabChange(id)}
                aria-current={tab === id ? 'page' : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{title}</span>
                {badge > 0 && (
                  <b className={`admin-menu-badge ${id === 'products' ? 'warning' : ''}`}>
                    {formatNumber(badge)}
                  </b>
                )}
              </VibeButton>
            );
          })}
        </nav>

        <p className="admin-overline admin-design-title">ظاهر فروشگاه</p>
        <VibeButton variant="ghost" type="button" className="admin-theme-shortcut" onClick={onOpenTheme}>
          <Sparkles size={18} aria-hidden="true" />
          <span>قالب و رنگ‌ها</span>
          <ArrowDownLeft size={15} aria-hidden="true" />
        </VibeButton>

        <div className="admin-sidebar-bottom">
          <VibeButton variant="ghost" type="button" onClick={onOpenHelp}>
            <CircleHelp size={18} aria-hidden="true" />
            راهنما
          </VibeButton>
          <VibeButton variant="ghost" type="button" onClick={onOpenTheme}>
            <Settings2 size={18} aria-hidden="true" />
            تنظیمات ظاهری
          </VibeButton>
          <Link href="/">
            <LogOut size={18} aria-hidden="true" />
            بازگشت به فروشگاه
          </Link>
          <div className="admin-profile">
            <span className="profile-avatar" aria-hidden="true">
              ه
            </span>
            <span>
              مدیر هاون
              <small dir="ltr">{username || 'مدیر فروشگاه'}</small>
            </span>
            <VibeButton
              variant="ghost"
              size="icon"
              type="button"
              className="admin-profile-logout"
              onClick={onLogout}
              aria-label="خروج از حساب مدیریت"
              title="خروج"
            >
              <LogOut size={15} />
            </VibeButton>
          </div>
        </div>
      </aside>
    </>
  );
}
