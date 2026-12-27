'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  CalendarDays,
  Check,
  Clock3,
  ExternalLink,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from '@/components/ui/hugeicons';
import type { CSSProperties } from 'react';
import type { DashboardData, TabId } from '@/components/admin/types';
import { StatusBadge } from '@/components/admin/admin-primitives';
import { themes, useStoreTheme } from '@/components/ui/theme-provider';
import {
  formatCompactMoney,
  formatMoney,
  formatNumber,
  formatPercent,
  formatToman,
} from '@/lib/admin/format';
import { RANGE_OPTIONS, type RangeDays } from '@/lib/admin/order-status';
import { Select } from '@/components/ui/select';
import { Button as VibeButton } from '@/components/ui/button';

const CHART_COLORS = ['var(--admin-accent)', '#9bc8bb', '#e8c77f', '#b5a2dd', '#dc8e9e'];

function Delta({ value }: { value: number | null }) {
  if (value === null) {
    return (
      <span className="admin-delta neutral" title="در دوره قبل داده‌ای برای مقایسه ثبت نشده است">
        —
      </span>
    );
  }
  const positive = value >= 0;
  return (
    <span className={`admin-delta ${positive ? 'positive' : 'negative'}`}>
      {positive ? <TrendingUp size={13} aria-hidden="true" /> : <TrendingDown size={13} aria-hidden="true" />}
      {formatPercent(Math.abs(value))}
    </span>
  );
}

export function OverviewTab({
  data,
  range,
  onRangeChange,
  onRefresh,
  refreshing,
  onNavigate,
  onOpenOrder,
  onAddProduct,
}: {
  data: DashboardData;
  range: RangeDays;
  onRangeChange: (range: RangeDays) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onNavigate: (tab: TabId) => void;
  onOpenOrder: (orderId: string) => void;
  onAddProduct: () => void;
}) {
  const { theme, setTheme } = useStoreTheme();

  const stats = [
    {
      key: 'revenue',
      label: 'فروش پرداخت‌شده',
      value: formatMoney(data.stats.revenue),
      money: true,
      delta: data.stats.revenueChange,
      icon: Wallet,
      tone: 'pink',
      target: 'payments' as TabId,
    },
    {
      key: 'orders',
      label: 'سفارش‌های دوره',
      value: formatNumber(data.stats.orders),
      money: false,
      delta: data.stats.ordersChange,
      icon: ShoppingBag,
      tone: 'violet',
      target: 'orders' as TabId,
    },
    {
      key: 'average',
      label: 'میانگین خرید پرداخت‌شده',
      value: formatMoney(data.stats.averageOrder),
      money: true,
      delta: null,
      icon: Box,
      tone: 'blue',
      target: 'payments' as TabId,
    },
    {
      key: 'customers',
      label: 'مشتری‌های تازه',
      value: formatNumber(data.stats.newCustomers),
      money: false,
      delta: null,
      icon: Users,
      tone: 'gold',
      target: 'customers' as TabId,
    },
  ];

  const maxRevenue = Math.max(...data.days.map((day) => day.revenue), 1);
  const step = data.days.length > 1 ? 640 / (data.days.length - 1) : 640;
  const chartPoints = data.days
    .map((day, index) => {
      const x = Math.round(index * step);
      const y = Math.round(180 - (day.revenue / maxRevenue) * 155);
      return `${x},${y}`;
    })
    .join(' ');
  const chartArea = data.days.length ? `0,190 ${chartPoints} 640,190` : '';
  const labelEvery = data.days.length <= 7 ? 1 : data.days.length <= 30 ? 5 : 15;

  let paymentOffset = 0;
  const paymentGradient = data.paymentMethods
    .map((method, index) => {
      const from = paymentOffset;
      paymentOffset += method.percent;
      return `${CHART_COLORS[index % CHART_COLORS.length]} ${from}% ${paymentOffset}%`;
    })
    .join(', ');

  return (
    <div className="admin-overview">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">
            {new Intl.DateTimeFormat('fa-IR-u-ca-persian', { dateStyle: 'full' }).format(new Date())}
          </span>
          <h1>
            سلام، مدیر هاون <span aria-hidden="true">☀️</span>
          </h1>
          <p>نمای کلی فروشگاهت را اینجا ببین و سریع به کارهای مهم برس.</p>
        </div>
        <label className="admin-date-button">
          <CalendarDays size={17} aria-hidden="true" />
          <Select
            value={range}
            onChange={(event) => onRangeChange(Number(event.target.value) as RangeDays)}
            aria-label="بازه گزارش"
            options={RANGE_OPTIONS.map((option) => ({
              value: String(option),
              label: `${formatNumber(option)} روز گذشته`,
            }))}
          />
        </label>
      </div>

      {data.source === 'preview' && (
        <div className="admin-demo-note">
          حالت پیش‌نمایش فعال است؛ داده‌های زیر نمونه هستند. برای گزارش واقعی، اتصال پایگاه داده و ثبت سفارش را بررسی کن.
        </div>
      )}

      <div className="admin-quick-actions">
        <VibeButton variant="ghost" type="button" className="admin-quick-action primary" onClick={onAddProduct}>
          <span className="admin-quick-icon">
            <Plus size={18} />
          </span>
          <span>
            <strong>افزودن محصول</strong>
            <small>رنگ، سایز و موجودی را ثبت کن</small>
          </span>
          <ArrowLeft size={15} aria-hidden="true" />
        </VibeButton>
        <VibeButton variant="ghost" type="button" className="admin-quick-action" onClick={() => onNavigate('orders')}>
          <span className="admin-quick-icon amber">
            <Clock3 size={18} />
          </span>
          <span>
            <strong>{formatNumber(data.stats.pendingOrders)} سفارش در انتظار</strong>
            <small>پیگیری پرداخت و آماده‌سازی</small>
          </span>
          <ArrowLeft size={15} aria-hidden="true" />
        </VibeButton>
        <Link href="/" className="admin-quick-action" target="_blank">
          <span className="admin-quick-icon green">
            <ExternalLink size={18} />
          </span>
          <span>
            <strong>مشاهده فروشگاه</strong>
            <small>بررسی تجربه خرید مشتری</small>
          </span>
          <ArrowLeft size={15} aria-hidden="true" />
        </Link>
      </div>

      <div className="admin-stats-grid">
        {stats.map(({ key, label, value, money, delta, icon: Icon, tone, target }) => (
          <VibeButton
            variant="ghost"
            type="button"
            key={key}
            className="admin-stat-card"
            onClick={() => onNavigate(target)}
            title={`رفتن به ${target === 'orders' ? 'سفارش‌ها' : target === 'customers' ? 'مشتریان' : 'پرداخت‌ها'}`}
          >
            <span className="admin-stat-top">
              <span>{label}</span>
              <span className={`admin-stat-icon ${tone}`}>
                <Icon size={18} aria-hidden="true" />
              </span>
            </span>
            <span className="admin-stat-value">
              {value}
              {money && <small>تومان</small>}
            </span>
            <span className="admin-stat-foot">
              {delta === null ? (
                <>
                  <span className="admin-delta neutral">—</span>
                  <span>داده‌ای برای مقایسه نیست</span>
                </>
              ) : (
                <>
                  <Delta value={delta} />
                  <span>نسبت به دوره قبل</span>
                </>
              )}
            </span>
          </VibeButton>
        ))}
      </div>

      {data.inventory.lowStockCount > 0 && (
        <VibeButton variant="ghost" type="button" className="admin-alert-banner" onClick={() => onNavigate('products')}>
          <span className="admin-alert-icon">
            <AlertTriangle size={17} />
          </span>
          <span>
            <strong>{formatNumber(data.inventory.lowStockCount)} تنوع محصول کم‌موجود است</strong>
            <small>برای جلوگیری از توقف فروش، موجودی انبار را بررسی کن.</small>
          </span>
          <ArrowLeft size={15} aria-hidden="true" />
        </VibeButton>
      )}

      <div className="admin-panels">
        <article className="admin-panel admin-sales-panel">
          <div className="admin-panel-head">
            <div>
              <h2>گزارش فروش</h2>
              <p>مبلغ پرداخت‌های موفق در {data.rangeLabel}</p>
            </div>
            <VibeButton
              variant="ghost"
              size="icon"
              type="button"
              className={`admin-dots ${refreshing ? 'is-busy' : ''}`}
              aria-label="به‌روزرسانی گزارش فروش"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <RefreshCw size={16} />
            </VibeButton>
          </div>
          <div className="admin-chart-summary">
            <strong>
              {formatMoney(data.stats.revenue)} <small>تومان</small>
            </strong>
            <Delta value={data.stats.revenueChange} />
          </div>
          <div className="admin-chart">
            <div className="chart-y" aria-hidden="true">
              <span>{formatCompactMoney(maxRevenue)}</span>
              <span>{formatCompactMoney(maxRevenue / 2)}</span>
              <span>۰</span>
            </div>
            <div className="chart-lines">
              <i />
              <i />
              <i />
              <svg viewBox="0 0 640 190" preserveAspectRatio="none" role="img" aria-label="نمودار فروش دوره">
                <defs>
                  <linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--admin-accent)" stopOpacity=".24" />
                    <stop offset="100%" stopColor="var(--admin-accent)" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                {data.stats.revenue > 0 && (
                  <>
                    <polygon className="chart-area" points={chartArea} />
                    <polyline className="chart-stroke" points={chartPoints} />
                    {data.days.map((day, index) => {
                      if (day.revenue <= 0) return null;
                      const x = Math.round(index * step);
                      const y = Math.round(180 - (day.revenue / maxRevenue) * 155);
                      return (
                        <circle key={day.key} className="admin-chart-point" cx={x} cy={y} r={data.days.length > 30 ? 1.6 : 2.8}>
                          <title>
                            {day.label}: {formatToman(day.revenue)}
                          </title>
                        </circle>
                      );
                    })}
                  </>
                )}
              </svg>
              {data.stats.revenue === 0 && (
                <div className="admin-chart-empty">
                  <ShoppingBag size={20} aria-hidden="true" />
                  <span>در این دوره فروش پرداخت‌شده‌ای ثبت نشده است.</span>
                </div>
              )}
              <div className="chart-x" aria-hidden="true">
                {data.days.map((day, index) => (
                  <span key={day.key}>
                    {index % labelEvery === 0 || index === data.days.length - 1 ? day.label : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="admin-panel admin-channel-panel">
          <div className="admin-panel-head">
            <div>
              <h2>روش‌های پرداخت</h2>
              <p>سهم مبلغ پرداخت‌شده در {data.rangeLabel}</p>
            </div>
            <VibeButton
              variant="ghost"
              size="icon"
              type="button"
              className={`admin-dots ${refreshing ? 'is-busy' : ''}`}
              aria-label="به‌روزرسانی روش‌های پرداخت"
              onClick={onRefresh}
              disabled={refreshing}
            >
              <RefreshCw size={16} />
            </VibeButton>
          </div>
          <div
            className={`channel-donut ${data.paymentMethods.length ? '' : 'is-empty'}`}
            style={{
              background: data.paymentMethods.length
                ? `conic-gradient(${paymentGradient})`
                : 'var(--surface-muted)',
            }}
          >
            <div>
              <strong>{formatNumber(data.stats.paidOrders)}</strong>
              <small>پرداخت موفق</small>
            </div>
          </div>
          <div className="channel-legend">
            {data.paymentMethods.length ? (
              data.paymentMethods.map((method, index) => (
                <span key={method.key}>
                  <i style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />
                  {method.name}
                  <b>
                    {formatNumber(method.count)} تراکنش · {formatPercent(method.percent)}
                  </b>
                </span>
              ))
            ) : (
              <span className="channel-legend-empty">در این بازه پرداخت موفقی ثبت نشده است.</span>
            )}
          </div>
        </article>
      </div>

      <section className="admin-panel admin-orders-panel">
        <div className="admin-panel-head">
          <div>
            <h2>سفارش‌های اخیر</h2>
            <p>آخرین سفارش‌های ثبت‌شده در فروشگاه</p>
          </div>
          <VibeButton variant="ghost" size="sm" type="button" className="admin-view-all" onClick={() => onNavigate('orders')}>
            مشاهده همه <ArrowLeft size={14} />
          </VibeButton>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-orders-table">
            <thead>
              <tr>
                <th>شماره سفارش</th>
                <th>مشتری</th>
                <th>محصول</th>
                <th>مبلغ</th>
                <th>وضعیت</th>
                <th>ثبت</th>
              </tr>
            </thead>
            <tbody>
              {data.recentOrders.length ? (
                data.recentOrders.map((order) => (
                  <tr key={order.id} className="admin-clickable-row" onClick={() => onOpenOrder(order.id)}>
                    <td className="order-id">
                      <VibeButton variant="ghost" size="sm" type="button" className="admin-order-link">
                        {order.id}
                      </VibeButton>
                    </td>
                    <td>
                      <span className="order-customer-avatar">{order.customer[0]}</span>
                      {order.customer}
                    </td>
                    <td>
                      {order.item}
                      {order.itemCount > 1 && <small> +{formatNumber(order.itemCount - 1)} قلم</small>}
                    </td>
                    <td>
                      {formatMoney(order.amount)} <small>تومان</small>
                    </td>
                    <td>
                      <StatusBadge status={order.statusCode} label={order.status} />
                    </td>
                    <td>{order.date}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="admin-empty-orders">
                    هنوز سفارشی ثبت نشده است.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="admin-inventory-note">
          موجودی متغیرهای فعال: {formatNumber(data.inventory.availableUnits)} عدد ·{' '}
          {formatNumber(data.inventory.variants)} تنوع محصول
        </p>
      </section>

      <section id="theme-picker" className="admin-panel theme-panel">
        <div className="admin-panel-head">
          <div>
            <h2>قالب و رنگ فروشگاه</h2>
            <p>با انتخاب هر تم، ظاهر فروشگاه در همان لحظه به‌روز می‌شود.</p>
          </div>
          <span className="theme-sync">
            <Check size={14} /> ذخیره خودکار
          </span>
        </div>
        <div className="admin-themes">
          {themes.map((item) => (
            <VibeButton
              variant="ghost"
              key={item.id}
              type="button"
              onClick={() => setTheme(item.id)}
              className={`admin-theme-card ${theme === item.id ? 'selected' : ''}`}
              aria-pressed={theme === item.id}
            >
              <span className="theme-preview" style={{ '--swatch': item.color } as CSSProperties}>
                <i />
                <i />
                <i />
              </span>
              <span className="theme-card-copy">
                <strong>{item.name}</strong>
                <small>{item.note}</small>
              </span>
              <span className="theme-check">{theme === item.id && <Check size={14} />}</span>
            </VibeButton>
          ))}
        </div>
        <div className="theme-source-note">
          <Sparkles size={15} /> تم‌ها بر اساس سیستم طراحی فروشگاه هاون آماده شده‌اند.
        </div>
      </section>

      <div className="admin-overview-footer">
        <span>
          <Package size={14} /> آخرین به‌روزرسانی گزارش: {data.rangeLabel}
        </span>
        <VibeButton variant="ghost" size="sm" type="button" className="admin-view-all" onClick={() => onNavigate('products')}>
          مدیریت محصولات <ArrowLeft size={14} />
        </VibeButton>
      </div>
    </div>
  );
}
