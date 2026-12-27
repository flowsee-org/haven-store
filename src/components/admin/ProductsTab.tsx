'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Eye,
  Package,
  PackageOpen,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  X,
} from '@/components/ui/hugeicons';
import type { AdminProduct } from '@/components/admin/types';
import {
  AdminErrorState,
  ConfirmDialog,
  EmptyState,
  ProductThumb,
  Spinner,
  TableSkeleton,
} from '@/components/admin/admin-primitives';
import { formatDateTime, formatMoney, formatNumber } from '@/lib/admin/format';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button as VibeButton } from '@/components/ui/button';
import {
  STOCK_ALERTS_EVENT,
  STOCK_ALERTS_STORAGE_KEY,
  type StockAlertDto,
} from '@/lib/stock-alerts';
import {
  readLocalStockAlerts,
  removeLocalStockAlert,
  setLocalStockAlertNotified,
} from '@/lib/client/stock-alerts';

const LOW_STOCK_THRESHOLD = 5;

function productStock(product: AdminProduct): number {
  return product.variants.reduce((sum, variant) => sum + (variant.stock || 0), 0);
}

function uniqueValues(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

export function ProductsTab({
  products,
  loading,
  query,
  onQueryChange,
  onRefresh,
  onAdd,
  onEdit,
  onDelete,
  onToggleActive,
  notify,
  onUnauthorized,
}: {
  products: AdminProduct[];
  loading: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  onRefresh: () => void;
  onAdd: () => void;
  onEdit: (product: AdminProduct) => void;
  onDelete: (product: AdminProduct) => Promise<void>;
  onToggleActive: (product: AdminProduct, next: boolean) => Promise<void>;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  onUnauthorized: () => void;
}) {
  const [category, setCategory] = useState('ALL');
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'active' | 'inactive'>('ALL');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'low' | 'out'>('ALL');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [alerts, setAlerts] = useState<StockAlertDto[]>([]);
  const [alertsPreview, setAlertsPreview] = useState(false);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState('');
  const [alertProduct, setAlertProduct] = useState<AdminProduct | null>(null);
  const [alertActionId, setAlertActionId] = useState<string | null>(null);

  const loadAlerts = useCallback(
    async (signal?: AbortSignal) => {
      setAlertsLoading(true);
      setAlertsError('');
      try {
        const response = await fetch('/api/admin/stock-alerts', {
          cache: 'no-store',
          signal,
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error ?? 'درخواست‌های خبرم کن دریافت نشدند. دوباره تلاش کن.');
        }
        if (body.preview) {
          setAlertsPreview(true);
          setAlerts(readLocalStockAlerts());
        } else {
          setAlertsPreview(false);
          setAlerts(Array.isArray(body.alerts) ? body.alerts : []);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAlertsError(
          err instanceof Error ? err.message : 'درخواست‌های خبرم کن دریافت نشدند. دوباره تلاش کن.'
        );
      } finally {
        if (!signal?.aborted) setAlertsLoading(false);
      }
    },
    [onUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAlerts(controller.signal);
    return () => controller.abort();
  }, [loadAlerts]);

  useEffect(() => {
    if (!alertsPreview) return;
    const refresh = () => setAlerts(readLocalStockAlerts());
    const onStorage = (event: StorageEvent) => {
      if (event.key === STOCK_ALERTS_STORAGE_KEY) refresh();
    };
    window.addEventListener(STOCK_ALERTS_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(STOCK_ALERTS_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [alertsPreview]);

  useEffect(() => {
    if (!alertProduct) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAlertProduct(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [alertProduct]);

  const alertStats = useMemo(() => {
    const stats = new Map<string, { total: number; pending: number }>();
    for (const alert of alerts) {
      const current = stats.get(alert.productSlug) ?? { total: 0, pending: 0 };
      current.total += 1;
      if (!alert.notified) current.pending += 1;
      stats.set(alert.productSlug, current);
    }
    return stats;
  }, [alerts]);

  const productAlerts = useMemo(() => {
    if (!alertProduct) return [];
    return alerts
      .filter((alert) => alert.productSlug === alertProduct.slug)
      .sort(
        (a, b) =>
          Number(a.notified) - Number(b.notified) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  }, [alerts, alertProduct]);

  const openAlerts = (product: AdminProduct) => {
    setAlertProduct(product);
    setAlertsError('');
    if (alertsPreview) setAlerts(readLocalStockAlerts());
    else void loadAlerts();
  };

  const toggleAlertNotified = async (alert: StockAlertDto) => {
    if (alertActionId) return;
    const nextNotified = !alert.notified;
    setAlertActionId(alert.id);
    try {
      if (alertsPreview) {
        setAlerts(setLocalStockAlertNotified(alert.id, nextNotified));
      } else {
        const response = await fetch(`/api/admin/stock-alerts/${encodeURIComponent(alert.id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ notified: nextNotified }),
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error ?? 'تغییر وضعیت درخواست انجام نشد. دوباره تلاش کن.');
        }
        setAlerts((current) =>
          current.map((item) =>
            item.id === alert.id
              ? body.alert ?? {
                  ...item,
                  notified: nextNotified,
                  notifiedAt: nextNotified ? new Date().toISOString() : null,
                }
              : item
          )
        );
      }
      notify(nextNotified ? 'درخواست علامت‌گذاری شد.' : 'درخواست به حالت در انتظار برگشت.');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'تغییر وضعیت درخواست انجام نشد. دوباره تلاش کن.',
        'error'
      );
    } finally {
      setAlertActionId(null);
    }
  };

  const deleteAlert = async (alert: StockAlertDto) => {
    if (alertActionId) return;
    setAlertActionId(alert.id);
    try {
      if (alertsPreview) {
        setAlerts(removeLocalStockAlert(alert.id));
      } else {
        const response = await fetch(`/api/admin/stock-alerts/${encodeURIComponent(alert.id)}`, {
          method: 'DELETE',
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(body.error ?? 'حذف درخواست انجام نشد. دوباره تلاش کن.');
        }
        setAlerts((current) => current.filter((item) => item.id !== alert.id));
      }
      notify('درخواست «خبرم کن» حذف شد.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'حذف درخواست انجام نشد. دوباره تلاش کن.', 'error');
    } finally {
      setAlertActionId(null);
    }
  };

  const categories = useMemo(
    () => uniqueValues(products.map((product) => product.categorySlug ?? product.category)),
    [products]
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return products.filter((product) => {
      const stock = productStock(product);
      const matchesQuery =
        !normalizedQuery ||
        `${product.title} ${product.category} ${product.pattern ?? ''} ${product.slug}`
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesCategory = category === 'ALL' || (product.categorySlug ?? product.category) === category;
      const matchesActive =
        activeFilter === 'ALL' ||
        (activeFilter === 'active' ? product.isActive : !product.isActive);
      const matchesStock =
        stockFilter === 'ALL' ||
        (stockFilter === 'out' ? stock === 0 : stock > 0 && stock <= LOW_STOCK_THRESHOLD);
      return matchesQuery && matchesCategory && matchesActive && matchesStock;
    });
  }, [products, query, category, activeFilter, stockFilter]);

  const activeCount = products.filter((product) => product.isActive).length;
  const lowStockCount = products.filter((product) => {
    const stock = productStock(product);
    return stock > 0 && stock <= LOW_STOCK_THRESHOLD;
  }).length;
  const outOfStockCount = products.filter((product) => productStock(product) === 0).length;
  const totalUnits = products.reduce((sum, product) => sum + productStock(product), 0);
  const hasMockProducts = products.some((product) => product.isMock);

  const handleToggle = async (product: AdminProduct, next: boolean) => {
    setTogglingId(product.id);
    try {
      await onToggleActive(product, next);
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await onDelete(deleteTarget);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-products-tab">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">مدیریت کاتالوگ</span>
          <h1>محصولات</h1>
          <p>محصول، رنگ‌بندی، سایز و موجودی انبار را از اینجا مدیریت کن.</p>
        </div>
        <div className="admin-page-actions">
          <VibeButton
            variant="ghost"
            className="admin-button admin-button-ghost"
            onClick={() => {
              onRefresh();
              void loadAlerts();
            }}
            disabled={loading}
          >
            {loading ? <Spinner size={15} /> : <RefreshCw size={15} />}
            به‌روزرسانی
          </VibeButton>
          <VibeButton variant="default" className="admin-button admin-button-primary" onClick={onAdd}>
            <Plus size={16} /> افزودن محصول
          </VibeButton>
        </div>
      </div>

      <div className="admin-mini-stats">
        <div>
          <span>کل محصولات</span>
          <strong>{formatNumber(products.length)}</strong>
        </div>
        <div>
          <span>محصولات فعال</span>
          <strong>{formatNumber(activeCount)}</strong>
        </div>
        <div className="warning">
          <span>کم‌موجود / ناموجود</span>
          <strong>
            {formatNumber(lowStockCount)} / {formatNumber(outOfStockCount)}
          </strong>
        </div>
        <div>
          <span>مجموع موجودی</span>
          <strong>{formatNumber(totalUnits)} عدد</strong>
        </div>
      </div>

      {hasMockProducts && (
        <div className="admin-demo-note">
          کاتالوگ پیش‌فرض نمایش داده می‌شود. با «ثبت در دیتابیس» اولین محصول واقعی را اضافه کن؛ بعد از آن، مدیریت محصولات روی داده‌های پایگاه داده انجام می‌شود.
        </div>
      )}

      <section className="admin-panel admin-orders-panel">
        <div className="admin-panel-head admin-panel-head-wrap">
          <div>
            <h2>لیست محصولات {products.length ? `(${formatNumber(filtered.length)})` : ''}</h2>
            <p>جستجو، فیلتر موجودی و ویرایش سریع محصولات</p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search-field">
              <Search size={15} aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="نام محصول، دسته یا طرح…"
                aria-label="جستجوی محصول"
              />
              {query && (
                <VibeButton variant="ghost" size="icon" className="admin-search-clear" type="button" onClick={() => onQueryChange('')} aria-label="پاک کردن جستجو">
                  <X size={14} />
                </VibeButton>
              )}
            </label>
            <label className="admin-filter-select">
              <Select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                aria-label="دسته‌بندی"
                options={[
                  { value: 'ALL', label: 'همه دسته‌ها' },
                  ...categories.map((item) => ({ value: item, label: item })),
                ]}
              />
            </label>
            <label className="admin-filter-select">
              <Select
                value={activeFilter}
                onChange={(event) => setActiveFilter(event.target.value as typeof activeFilter)}
                aria-label="وضعیت نمایش"
                options={[
                  { value: 'ALL', label: 'همه وضعیت‌ها' },
                  { value: 'active', label: 'فعال' },
                  { value: 'inactive', label: 'غیرفعال' },
                ]}
              />
            </label>
            <label className="admin-filter-select">
              <Select
                value={stockFilter}
                onChange={(event) => setStockFilter(event.target.value as typeof stockFilter)}
                aria-label="وضعیت موجودی"
                options={[
                  { value: 'ALL', label: 'همه موجودی‌ها' },
                  { value: 'low', label: 'کم‌موجود' },
                  { value: 'out', label: 'ناموجود' },
                ]}
              />
            </label>
          </div>
        </div>

        <div className="admin-table-wrap" aria-busy={loading}>
          <table className="admin-orders-table admin-products-table">
            <thead>
              <tr>
                <th>تصویر</th>
                <th>نام محصول</th>
                <th>دسته / طرح</th>
                <th>رنگ‌ها</th>
                <th>سایزها</th>
                <th>موجودی</th>
                <th>خبرم کن</th>
                <th>قیمت</th>
                <th>نمایش</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {loading && products.length === 0 ? (
                <TableSkeleton rows={6} cols={10} />
              ) : filtered.length ? (
                filtered.map((product) => {
                  const stock = productStock(product);
                  const colors = uniqueValues(product.variants.map((variant) => variant.colorHex));
                  const colorNames = uniqueValues(product.variants.map((variant) => variant.colorName));
                  const sizes = uniqueValues(product.variants.map((variant) => variant.size));
                  const stockTone = stock === 0 ? 'out' : stock <= LOW_STOCK_THRESHOLD ? 'low' : 'ok';

                  return (
                    <tr key={product.id}>
                      <td>
                        <ProductThumb src={product.images?.[0]} alt={product.title} />
                      </td>
                      <td>
                        <span className="admin-product-name">
                          <strong>{product.title}</strong>
                          <small dir="ltr">{product.slug}</small>
                        </span>
                      </td>
                      <td>
                        <span className="admin-product-meta">
                          <strong>{product.category}</strong>
                          <small>{product.pattern || 'ساده'}</small>
                        </span>
                      </td>
                      <td>
                        <span className="admin-color-dots">
                          {colors.slice(0, 5).map((color, index) => (
                            <i
                              key={color}
                              style={{ background: color }}
                              title={colorNames[index] || color}
                            />
                          ))}
                          {colors.length > 5 && <b>+{formatNumber(colors.length - 5)}</b>}
                        </span>
                      </td>
                      <td>
                        <span className="admin-size-chips">
                          {sizes.slice(0, 4).map((size) => (
                            <i key={size}>{size}</i>
                          ))}
                          {sizes.length > 4 && <b>+{formatNumber(sizes.length - 4)}</b>}
                        </span>
                      </td>
                      <td>
                        <span className={`admin-stock-badge ${stockTone}`}>
                          {stock === 0 ? 'ناموجود' : `${formatNumber(stock)} عدد`}
                        </span>
                        <small className="admin-stock-variants">
                          {formatNumber(product.variants.length)} تنوع
                        </small>
                      </td>
                      <td>
                        {(() => {
                          const stats = alertStats.get(product.slug);
                          const total = stats?.total ?? 0;
                          const pending = stats?.pending ?? 0;
                          return (
                            <VibeButton
                              variant="ghost"
                              size="sm"
                              type="button"
                              className={`admin-notify-count${total ? ' has-items' : ''}${pending ? ' has-pending' : ''}`}
                              onClick={() => openAlerts(product)}
                              aria-label={`درخواست‌های خبرم کن ${product.title}`}
                              title={
                                total
                                  ? `${formatNumber(total)} درخواست${pending ? ` · ${formatNumber(pending)} در انتظار` : ''}`
                                  : 'درخواست‌های خبرم کن'
                              }
                            >
                              <Bell size={14} aria-hidden="true" />
                              <span>{total ? formatNumber(total) : '—'}</span>
                            </VibeButton>
                          );
                        })()}
                      </td>
                      <td>
                        {product.basePrice ? (
                          <span className="admin-price">
                            {formatMoney(product.basePrice)} <small>تومان</small>
                          </span>
                        ) : (
                          <span className="admin-muted">به‌زودی</span>
                        )}
                      </td>
                      <td>
                        {product.isMock ? (
                          <span className="admin-mock-badge">پیش‌فرض</span>
                        ) : (
                          <button
                            type="button"
                            role="switch"
                            aria-checked={product.isActive}
                            aria-label={`${product.isActive ? 'غیرفعال کردن' : 'فعال کردن'} ${product.title}`}
                            className={`admin-switch ${product.isActive ? 'on' : ''}`}
                            onClick={() => void handleToggle(product, !product.isActive)}
                            disabled={togglingId === product.id}
                          >
                            <span />
                            {togglingId === product.id && <Spinner size={11} />}
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="admin-row-actions">
                          <VibeButton
                            variant="ghost"
                            size="icon"
                            type="button"
                            className="admin-icon-button"
                            onClick={() => onEdit(product)}
                            title={product.isMock ? 'ثبت در دیتابیس و ویرایش' : 'ویرایش محصول'}
                            aria-label={product.isMock ? 'ثبت در دیتابیس و ویرایش' : 'ویرایش محصول'}
                          >
                            <Pencil size={14} />
                          </VibeButton>
                          {!product.isMock && (
                            <VibeButton
                              variant="ghost"
                              size="icon"
                              type="button"
                              className="admin-icon-button danger"
                              onClick={() => setDeleteTarget(product)}
                              title="حذف محصول"
                              aria-label={`حذف ${product.title}`}
                            >
                              <Trash2 size={14} />
                            </VibeButton>
                          )}
                          <Link
                            href={`/products/${product.slug}`}
                            className="admin-icon-button"
                            target="_blank"
                            title="مشاهده در فروشگاه"
                            aria-label={`مشاهده ${product.title} در فروشگاه`}
                          >
                            <Eye size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10}>
                    <EmptyState
                      icon={products.length ? PackageOpen : Package}
                      title={products.length ? 'محصولی با این فیلترها پیدا نشد' : 'هنوز محصولی ثبت نشده است'}
                      description={
                        products.length
                          ? 'عبارت جستجو یا فیلترها را تغییر بده.'
                          : 'اولین محصول فروشگاه را اضافه کن تا در ویترین نمایش داده شود.'
                      }
                      action={
                        products.length ? (
                          <VibeButton
                            variant="ghost"
                            className="admin-button admin-button-ghost"
                            onClick={() => {
                              onQueryChange('');
                              setCategory('ALL');
                              setActiveFilter('ALL');
                              setStockFilter('ALL');
                            }}
                          >
                            پاک کردن فیلترها
                          </VibeButton>
                        ) : (
                          <VibeButton variant="default" className="admin-button admin-button-primary" onClick={onAdd}>
                            <Plus size={15} /> افزودن محصول
                          </VibeButton>
                        )
                      }
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {alertProduct ? (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAlertProduct(null);
          }}
        >
          <div
            className="admin-modal admin-alert-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-stock-alert-title"
          >
            <header className="admin-modal-head">
              <div>
                <span className="admin-eyebrow">درخواست‌های موجودی</span>
                <h2 id="admin-stock-alert-title">خبرم کن · {alertProduct.title}</h2>
              </div>
              <VibeButton
                variant="ghost"
                size="icon"
                type="button"
                className="admin-icon-button"
                onClick={() => setAlertProduct(null)}
                aria-label="بستن"
              >
                <X size={18} />
              </VibeButton>
            </header>

            <div className="admin-modal-body">
              {alertsPreview ? (
                <div className="admin-demo-note">
                  در حالت بدون پایگاه‌داده، درخواست‌های «خبرم کن» در همین مرورگر نگه داشته می‌شوند.
                </div>
              ) : null}

              {alertsError ? (
                <AdminErrorState message={alertsError} onRetry={() => void loadAlerts()} compact />
              ) : alertsLoading && alerts.length === 0 ? (
                <div className="admin-detail-loading">
                  <Spinner size={20} />
                  <span>در حال دریافت درخواست‌ها…</span>
                </div>
              ) : productAlerts.length === 0 ? (
                <EmptyState
                  icon={Bell}
                  title="هنوز درخواستی ثبت نشده است"
                  description="وقتی مشتری برای سایز ناموجود این محصول «خبرم کن» را بزند، اینجا نمایش داده می‌شود."
                />
              ) : (
                <ul className="admin-alert-list">
                  {productAlerts.map((alert) => (
                    <li
                      key={alert.id}
                      className={`admin-alert-item${alert.notified ? ' is-notified' : ''}`}
                    >
                      <div className="admin-alert-main">
                        <span className="admin-alert-icon" aria-hidden="true">
                          <Bell size={16} />
                        </span>
                        <div>
                          <strong dir="ltr">
                            <a href={`tel:${alert.phone}`}>{alert.phone}</a>
                          </strong>
                          <small>
                            سایز {alert.size}
                            {alert.colorName ? ` · ${alert.colorName}` : ''} ·{' '}
                            {formatDateTime(alert.createdAt)}
                          </small>
                        </div>
                      </div>
                      <span
                        className={`admin-alert-state ${alert.notified ? 'is-notified' : 'is-pending'}`}
                      >
                        {alert.notified ? 'علامت‌خورده' : 'در انتظار'}
                      </span>
                      <div className="admin-alert-actions">
                        <VibeButton
                          variant="ghost"
                          size="sm"
                          type="button"
                          className="admin-button admin-button-ghost admin-button-sm"
                          onClick={() => void toggleAlertNotified(alert)}
                          disabled={alertActionId === alert.id}
                        >
                          {alert.notified ? <RotateCcw size={13} /> : <Check size={13} />}
                          {alert.notified ? 'برگشت به انتظار' : 'علامت بزن'}
                        </VibeButton>
                        <VibeButton
                          variant="ghost"
                          size="icon"
                          type="button"
                          className="admin-icon-button danger"
                          onClick={() => void deleteAlert(alert)}
                          disabled={alertActionId === alert.id}
                          aria-label="حذف درخواست"
                          title="حذف درخواست"
                        >
                          <Trash2 size={14} />
                        </VibeButton>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <footer className="admin-modal-foot">
              <VibeButton
                type="button"
                variant="ghost"
                className="admin-button admin-button-ghost"
                onClick={() => setAlertProduct(null)}
              >
                بستن
              </VibeButton>
            </footer>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف محصول"
        description={
          deleteTarget
            ? `محصول «${deleteTarget.title}» و همه تنوع‌های رنگ و سایز آن حذف می‌شود. این کار قابل بازگشت نیست.`
            : ''
        }
        confirmLabel="حذف محصول"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
