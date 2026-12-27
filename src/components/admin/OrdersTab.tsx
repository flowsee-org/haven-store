'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown01,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Eye,
  MapPin,
  PackageOpen,
  Phone,
  RefreshCw,
  Search,
  ShoppingCart,
  Tag,
  Truck,
  UserRound,
  X,
} from '@/components/ui/hugeicons';
import type {
  AdminOrderDetail,
  AdminOrderSummary,
  OrderListResponse,
} from '@/components/admin/types';
import {
  AdminErrorState,
  EmptyState,
  Pagination,
  PaymentStatusBadge,
  Spinner,
  StatusBadge,
  TableSkeleton,
} from '@/components/admin/admin-primitives';
import {
  CANONICAL_ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  getStatusOptions,
  normalizeOrderStatus,
  orderStatusLabel,
} from '@/lib/admin/order-status';
import { formatDateTime, formatMoney, formatNumber, formatToman } from '@/lib/admin/format';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button as VibeButton } from '@/components/ui/button';
import { receiptImageIdFromUrl } from '@/lib/receipts/image';
import { deliverySlotLabel } from '@/lib/validation/order';

export function OrdersTab({
  query,
  onQueryChange,
  statusFilter,
  onStatusFilterChange,
  onUnauthorized,
  notify,
  onOrderUpdated,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onUnauthorized: () => void;
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  onOrderUpdated: () => void;
}) {
  const [data, setData] = useState<OrderListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [detailOrder, setDetailOrder] = useState<AdminOrderDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [shippingCarrier, setShippingCarrier] = useState('');
  const [trackingSaving, setTrackingSaving] = useState(false);

  const loadOrders = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        if (query.trim()) params.set('q', query.trim());
        if (statusFilter !== 'ALL') params.set('status', statusFilter);

        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
          cache: 'no-store',
          signal,
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error ?? 'سفارش‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
        setData(body);
        if (body.page && body.page !== page) setPage(body.page);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'سفارش‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, pageSize, query, statusFilter, onUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadOrders(controller.signal);
    }, query.trim() ? 350 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadOrders, query]);

  useEffect(() => {
    setPage(1);
  }, [query, statusFilter, pageSize]);

  useEffect(() => {
    if (!detailOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDetailOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailOpen]);

  const openDetail = async (orderId: string) => {
    setDetailOpen(true);
    setDetailOrder(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        cache: 'no-store',
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'جزئیات سفارش دریافت نشد. روی سفارش دوباره بزن.');
      const order = body.order;
      setDetailOrder({
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        customerEmail: order.customerEmail ?? null,
        address: order.address,
        postalCode: order.postalCode,
        deliverySlot: order.deliverySlot ?? null,
        discountCode: order.discountCode ?? null,
        discountAmount: order.discountAmount ?? 0,
        totalAmount: order.totalAmount,
        status: order.status,
        statusLabel: order.statusLabel,
        paymentMethod: order.paymentMethod,
        paymentMethodLabel: order.paymentMethodLabel,
        paid: order.paid,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
        items: order.items ?? [],
        paymentReference: order.paymentReference ?? null,
        merchantCardPan: order.merchantCardPan ?? null,
        receiptUrl: order.receiptUrl ?? null,
        receiptReference: order.receiptReference ?? null,
        paymentExpiredAt: order.paymentExpiredAt ?? null,
        paymentVerifiedAt: order.paymentVerifiedAt ?? null,
        trackingNumber: order.trackingNumber ?? null,
        shippingCarrier: order.shippingCarrier ?? null,
      });
      setTrackingNumber(order.trackingNumber ?? '');
      setShippingCarrier(order.shippingCarrier ?? '');
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'جزئیات سفارش دریافت نشد. روی سفارش دوباره بزن.');
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (order: AdminOrderSummary, nextStatus: string) => {
    if (nextStatus === order.statusCode || updatingId) return;
    setUpdatingId(order.id);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'وضعیت سفارش تغییر نکرد. دوباره تلاش کن.');

      setData((current) => {
        if (!current) return current;
        return {
          ...current,
          orders: current.orders.map((item) =>
            item.id === order.id
              ? {
                  ...item,
                  statusCode: body.order.status,
                  status: body.order.statusLabel,
                  paymentStatus: body.order.paid ? 'PAID' : 'PENDING',
                  paymentMethod: body.order.paymentMethodLabel,
                }
              : item
          ),
        };
      });

      notify(
        body.unchanged
          ? 'وضعیت سفارش تغییری نکرد.'
          : body.restocked
            ? 'وضعیت سفارش به‌روزرسانی و موجودی انبار بازگردانده شد.'
            : 'وضعیت سفارش با موفقیت به‌روزرسانی شد.'
      );
      onOrderUpdated();
      void loadOrders();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'وضعیت سفارش تغییر نکرد. دوباره تلاش کن.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const copyOrderNumber = async (orderNumber: string) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      notify('شماره سفارش کپی شد.');
    } catch {
      notify('مرورگر اجازه کپی نداد. شماره سفارش را دستی بردار.', 'error');
    }
  };

  const exportCsv = async () => {
    if (!data || data.total === 0 || exporting) return;
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (statusFilter !== 'ALL') params.set('status', statusFilter);

      const response = await fetch(`/api/admin/orders/export?${params.toString()}`, {
        cache: 'no-store',
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? 'خروجی گرفتن از سفارش‌ها انجام نشد. دوباره تلاش کن.');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const disposition = response.headers.get('content-disposition') ?? '';
      const filename = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
      link.href = url;
      link.download = filename ?? `haven-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(`فایل CSV ${formatNumber(data.total)} سفارش آماده شد و دانلود شد.`);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'خروجی گرفتن از سفارش‌ها انجام نشد. دوباره تلاش کن.',
        'error'
      );
    } finally {
      setExporting(false);
    }
  };

  const saveTracking = async () => {
    if (!detailOrder || trackingSaving) return;
    setTrackingSaving(true);
    try {
      const response = await fetch(`/api/admin/orders/${encodeURIComponent(detailOrder.orderNumber)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trackingNumber: trackingNumber.trim(),
          shippingCarrier: shippingCarrier.trim(),
        }),
      });
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error ?? 'ذخیره اطلاعات رهگیری انجام نشد. دوباره تلاش کن.');
      setDetailOrder((current) =>
        current
          ? {
              ...current,
              trackingNumber: body.order?.trackingNumber ?? null,
              shippingCarrier: body.order?.shippingCarrier ?? null,
            }
          : current
      );
      setTrackingNumber(body.order?.trackingNumber ?? '');
      setShippingCarrier(body.order?.shippingCarrier ?? '');
      notify('اطلاعات رهگیری سفارش ذخیره شد.');
      void loadOrders();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'ذخیره اطلاعات رهگیری انجام نشد. دوباره تلاش کن.',
        'error'
      );
    } finally {
      setTrackingSaving(false);
    }
  };

  const statusOptions = useMemo(
    () => [
      { value: 'ALL', label: 'همه وضعیت‌ها' },
      ...CANONICAL_ORDER_STATUSES.map((status) => ({
        value: status,
        label: ORDER_STATUS_LABELS[status],
      })),
    ],
    []
  );

  const canEditTracking = detailOrder
    ? ['PAID', 'PROCESSING'].includes(normalizeOrderStatus(detailOrder.status) ?? '')
    : false;

  return (
    <div className="admin-orders-tab">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">مدیریت سفارش‌ها</span>
          <h1>سفارش‌ها</h1>
          <p>سفارش‌های فروشگاه را جستجو، بررسی و وضعیتشان را به‌روزرسانی کن.</p>
        </div>
        <div className="admin-page-actions">
          <VibeButton
            variant="ghost"
            className="admin-button admin-button-ghost"
            onClick={() => void exportCsv()}
            disabled={loading || exporting || !data || data.total === 0}
            title={!loading && data && data.total === 0 ? 'برای خروجی، سفارشی مطابق فیلترها وجود ندارد.' : 'خروجی CSV سفارش‌های فیلترشده'}
          >
            {exporting ? <Spinner size={15} /> : <ArrowDown01 size={15} />}
            {exporting ? 'در حال آماده‌سازی…' : 'خروجی CSV'}
          </VibeButton>
          <VibeButton variant="ghost" className="admin-button admin-button-ghost" onClick={() => void loadOrders()} disabled={loading}>
            {loading ? <Spinner size={15} /> : <RefreshCw size={15} />}
            به‌روزرسانی
          </VibeButton>
        </div>
      </div>

      {data && (
        <div className="admin-mini-stats">
          <div>
            <span>سفارش‌های فیلترشده</span>
            <strong>{formatNumber(data.summary.count)}</strong>
          </div>
          <div>
            <span>مبلغ کل سفارش‌ها</span>
            <strong>{formatToman(data.summary.totalAmount)}</strong>
          </div>
          <div className="paid">
            <span>مبلغ پرداخت‌شده</span>
            <strong>{formatToman(data.summary.paidAmount)}</strong>
          </div>
        </div>
      )}

      <section className="admin-panel admin-orders-panel">
        <div className="admin-panel-head admin-panel-head-wrap">
          <div>
            <h2>لیست سفارش‌ها {data ? `(${formatNumber(data.total)})` : ''}</h2>
            <p>وضعیت پرداخت و مراحل آماده‌سازی را از همین‌جا مدیریت کن.</p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search-field">
              <Search size={15} aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="شماره سفارش، نام یا موبایل…"
                aria-label="جستجوی سفارش"
              />
              {query && (
                <VibeButton variant="ghost" size="icon" className="admin-search-clear" type="button" onClick={() => onQueryChange('')} aria-label="پاک کردن جستجو">
                  <X size={14} />
                </VibeButton>
              )}
            </label>
            <label className="admin-filter-select">
              <Select
                value={statusFilter}
                onChange={(event) => onStatusFilterChange(event.target.value)}
                aria-label="فیلتر وضعیت سفارش"
                options={statusOptions}
              />
            </label>
            <label className="admin-filter-select">
              <Select
                value={pageSize}
                onChange={(event) => setPageSize(Number(event.target.value))}
                aria-label="تعداد در هر صفحه"
                options={[
                  { value: '10', label: '۱۰ در صفحه' },
                  { value: '20', label: '۲۰ در صفحه' },
                  { value: '50', label: '۵۰ در صفحه' },
                ]}
              />
            </label>
          </div>
        </div>

        {error ? (
          <AdminErrorState message={error} onRetry={() => void loadOrders()} compact />
        ) : (
          <>
            <div className="admin-table-wrap" aria-busy={loading}>
              <table className="admin-orders-table admin-orders-table-full">
                <thead>
                  <tr>
                    <th>شماره سفارش</th>
                    <th>مشتری</th>
                    <th>محصول</th>
                    <th>مبلغ</th>
                    <th>پرداخت</th>
                    <th>وضعیت سفارش</th>
                    <th>ثبت</th>
                    <th>جزئیات</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !data ? (
                    <TableSkeleton rows={6} cols={8} />
                  ) : data?.orders.length ? (
                    data.orders.map((order) => {
                      const options = getStatusOptions(order.statusCode);
                      const isUpdating = updatingId === order.id;
                      return (
                        <tr key={order.id}>
                          <td className="order-id">
                            <VibeButton variant="ghost" size="sm" type="button" className="admin-order-link" onClick={() => void openDetail(order.id)}>
                              {order.id}
                            </VibeButton>
                          </td>
                          <td>
                            <span className="order-customer-avatar">{order.customer[0]}</span>
                            <span className="admin-customer-cell">
                              <strong>{order.customer}</strong>
                              <small>{order.phone}</small>
                            </span>
                          </td>
                          <td>
                            <span className="admin-item-cell">
                              {order.item}
                              {order.itemCount > 1 && <small>{formatNumber(order.itemCount)} قلم</small>}
                            </span>
                          </td>
                          <td>
                            {formatMoney(order.amount)} <small>تومان</small>
                          </td>
                          <td>
                            <PaymentStatusBadge paid={order.paymentStatus === 'PAID'} />
                            <small className="admin-payment-method">{order.paymentMethod}</small>
                          </td>
                          <td>
                            {options.length > 1 ? (
                              <span className="admin-status-control">
                                {isUpdating && <Spinner size={13} />}
                                <Select
                                  className="admin-status-select"
                                  value={order.statusCode}
                                  onChange={(event) => void updateStatus(order, event.target.value)}
                                  disabled={isUpdating}
                                  aria-label={`تغییر وضعیت سفارش ${order.id}`}
                                  options={options}
                                />
                              </span>
                            ) : (
                              <StatusBadge status={order.statusCode} label={order.status} />
                            )}
                          </td>
                          <td>
                            <span className="admin-date-cell">
                              <CalendarDays size={12} aria-hidden="true" />
                              {order.date}
                            </span>
                          </td>
                          <td>
                            <VibeButton
                              variant="ghost"
                              size="icon"
                              type="button"
                              className="admin-icon-button"
                              onClick={() => void openDetail(order.id)}
                              aria-label={`مشاهده جزئیات سفارش ${order.id}`}
                              title="جزئیات سفارش"
                            >
                              <Eye size={15} />
                            </VibeButton>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8}>
                        <EmptyState
                          icon={PackageOpen}
                          title="سفارشی پیدا نشد"
                          description="فیلترها را تغییر بده یا عبارت جستجو را پاک کن."
                          action={
                            query || statusFilter !== 'ALL' ? (
                              <VibeButton
                                variant="ghost"
                                className="admin-button admin-button-ghost"
                                onClick={() => {
                                  onQueryChange('');
                                  onStatusFilterChange('ALL');
                                }}
                              >
                                پاک کردن فیلترها
                              </VibeButton>
                            ) : undefined
                          }
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {data && (
              <Pagination
                page={data.page}
                pageCount={data.pageCount}
                total={data.total}
                pageSize={data.pageSize}
                onPageChange={setPage}
                disabled={loading}
              />
            )}
          </>
        )}
      </section>

      {detailOpen && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailOpen(false);
          }}
        >
          <div className="admin-modal admin-modal-lg" role="dialog" aria-modal="true" aria-labelledby="admin-order-detail-title">
            <header className="admin-modal-head">
              <div>
                <span className="admin-eyebrow">جزئیات سفارش</span>
                <h2 id="admin-order-detail-title">{detailOrder?.orderNumber ?? 'در حال دریافت…'}</h2>
              </div>
              <VibeButton variant="ghost" size="icon" type="button" className="admin-icon-button" onClick={() => setDetailOpen(false)} aria-label="بستن">
                <X size={18} />
              </VibeButton>
            </header>

            <div className="admin-modal-body">
              {detailLoading ? (
                <div className="admin-detail-loading">
                  <Spinner size={22} />
                  <span>در حال دریافت جزئیات سفارش…</span>
                </div>
              ) : detailError ? (
                <AdminErrorState message={detailError} onRetry={() => detailOrder && void openDetail(detailOrder.orderNumber)} compact />
              ) : detailOrder ? (
                <>
                  <div className="admin-detail-top">
                    <StatusBadge status={detailOrder.status} label={detailOrder.statusLabel} />
                    <PaymentStatusBadge paid={detailOrder.paid} />
                    <VibeButton
                      variant="ghost"
                      className="admin-button admin-button-ghost admin-copy-button"
                      onClick={() => void copyOrderNumber(detailOrder.orderNumber)}
                    >
                      <Copy size={14} /> کپی شماره سفارش
                    </VibeButton>
                  </div>

                  <div className="admin-detail-grid">
                    <div className="admin-detail-item">
                      <span>
                        <UserRound size={14} /> مشتری
                      </span>
                      <strong>{detailOrder.customerName}</strong>
                    </div>
                    <div className="admin-detail-item">
                      <span>
                        <Phone size={14} /> موبایل
                      </span>
                      <a href={`tel:${detailOrder.customerPhone}`} dir="ltr">
                        {detailOrder.customerPhone}
                      </a>
                    </div>
                    <div className="admin-detail-item">
                      <span>
                        <CalendarDays size={14} /> تاریخ ثبت
                      </span>
                      <strong>{formatDateTime(detailOrder.createdAt)}</strong>
                    </div>
                    <div className="admin-detail-item">
                      <span>
                        <CreditCard size={14} /> روش پرداخت
                      </span>
                      <strong>{detailOrder.paymentMethodLabel}</strong>
                    </div>
                    {detailOrder.paymentMethod === 'CARD_TO_CARD' && (
                      <>
                        <div className="admin-detail-item admin-detail-wide">
                          <span>
                            <Copy size={14} /> شماره مرجع پرداخت
                          </span>
                          <strong dir="ltr">{detailOrder.paymentReference ?? '—'}</strong>
                        </div>
                        {detailOrder.receiptUrl && (
                          <div className="admin-detail-item admin-detail-wide">
                            <span>
                              <ExternalLink size={14} /> فیش پرداخت
                            </span>
                            <a
                              href={detailOrder.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.6rem', color: 'var(--accent, #bc264b)', textDecoration: 'underline' }}
                            >
                              {receiptImageIdFromUrl(detailOrder.receiptUrl) ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={detailOrder.receiptUrl}
                                  alt={`فیش پرداخت ${detailOrder.orderNumber}`}
                                  loading="lazy"
                                  style={{ width: '84px', height: '84px', objectFit: 'contain', borderRadius: '8px', border: '1px solid var(--line, #e5e7eb)', background: '#fff' }}
                                />
                              ) : null}
                              مشاهده فیش
                            </a>
                            {detailOrder.receiptReference && (
                              <span style={{ fontSize: '12px', color: 'var(--muted, #777b85)' }}>
                                · مرجع بانک: {detailOrder.receiptReference}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="admin-detail-item admin-detail-wide">
                          <span>
                            <Clock size={14} /> مهلت پرداخت
                          </span>
                          <strong>
                            {detailOrder.paymentExpiredAt
                              ? new Date(detailOrder.paymentExpiredAt).toLocaleString('fa-IR', {
                                  timeZone: 'Asia/Tehran',
                                  year: 'numeric',
                                  month: '2-digit',
                                  day: '2-digit',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </strong>
                        </div>
                        {detailOrder.paymentVerifiedAt && (
                          <div className="admin-detail-item admin-detail-wide">
                            <span>
                              <CheckCircle2 size={14} /> تایید شده در
                            </span>
                            <strong>
                              {new Date(detailOrder.paymentVerifiedAt).toLocaleString('fa-IR', {
                                timeZone: 'Asia/Tehran',
                                year: 'numeric',
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </strong>
                          </div>
                        )}
                      </>
                    )}
                    <div className="admin-detail-item admin-detail-wide">
                      <span>
                        <MapPin size={14} /> نشانی
                      </span>
                      <strong>{detailOrder.address}</strong>
                      {detailOrder.postalCode && <small>کد پستی: {detailOrder.postalCode}</small>}
                    </div>
                    <div className="admin-detail-item">
                      <span><Clock size={14} /> زمان پیشنهادی تحویل</span>
                      <strong>{deliverySlotLabel(detailOrder.deliverySlot)}</strong>
                    </div>
                    {detailOrder.discountCode && (
                      <div className="admin-detail-item">
                        <span><Tag size={14} /> کد تخفیف</span>
                        <strong dir="ltr">{detailOrder.discountCode} · {formatToman(detailOrder.discountAmount ?? 0)}</strong>
                      </div>
                    )}
                  </div>

                  {canEditTracking || detailOrder.trackingNumber || detailOrder.shippingCarrier ? (
                    <section className="admin-tracking-card" aria-label="اطلاعات ارسال و رهگیری">
                      <div className="admin-tracking-head">
                        <span className="admin-tracking-icon">
                          <Truck size={16} aria-hidden="true" />
                        </span>
                        <div>
                          <strong>ارسال و رهگیری</strong>
                          <small>
                            {canEditTracking
                              ? 'کد رهگیری و شرکت پست را ثبت کن تا در خروجی سفارش‌ها هم بیاید.'
                              : 'این سفارش در وضعیتی است که کد رهگیری آن دیگر قابل ویرایش نیست.'}
                          </small>
                        </div>
                      </div>
                      {canEditTracking ? (
                        <div className="admin-tracking-form">
                          <label>
                            <span>شرکت پست</span>
                            <Input
                              value={shippingCarrier}
                              onChange={(event) => setShippingCarrier(event.target.value)}
                              placeholder="پست ایران، تیپاکس…"
                              maxLength={80}
                              aria-label="شرکت پست"
                            />
                          </label>
                          <label>
                            <span>کد رهگیری</span>
                            <Input
                              dir="ltr"
                              value={trackingNumber}
                              onChange={(event) => setTrackingNumber(event.target.value)}
                              placeholder="مثلاً 1234567890"
                              maxLength={100}
                              aria-label="کد رهگیری"
                            />
                          </label>
                          <VibeButton
                            type="button"
                            variant="default"
                            className="admin-button admin-button-primary admin-tracking-save"
                            onClick={() => void saveTracking()}
                            disabled={trackingSaving}
                            aria-busy={trackingSaving}
                          >
                            {trackingSaving ? <Spinner size={14} /> : <CheckCircle2 size={15} />}
                            ذخیره رهگیری
                          </VibeButton>
                        </div>
                      ) : (
                        <div className="admin-tracking-readonly">
                          <span>کد رهگیری: <strong dir="ltr">{detailOrder.trackingNumber || '—'}</strong></span>
                          <span>شرکت پست: <strong>{detailOrder.shippingCarrier || '—'}</strong></span>
                        </div>
                      )}
                    </section>
                  ) : null}

                  <div className="admin-table-wrap admin-detail-items">
                    <table className="admin-orders-table">
                      <thead>
                        <tr>
                          <th>محصول</th>
                          <th>رنگ</th>
                          <th>سایز</th>
                          <th>تعداد</th>
                          <th>قیمت واحد</th>
                          <th>جمع</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailOrder.items.map((item, index) => (
                          <tr key={`${item.title}-${index}`}>
                            <td>
                              <strong>{item.title}</strong>
                            </td>
                            <td>{item.colorName}</td>
                            <td>{item.size}</td>
                            <td>{formatNumber(item.quantity)}</td>
                            <td>{formatToman(item.unitPrice)}</td>
                            <td>{formatToman(item.unitPrice * item.quantity)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="admin-detail-total">
                    <span>
                      <CheckCircle2 size={16} /> مبلغ نهایی سفارش
                    </span>
                    <strong>{formatToman(detailOrder.totalAmount)}</strong>
                  </div>
                </>
              ) : null}
            </div>

            <footer className="admin-modal-foot">
              <VibeButton type="button" variant="ghost" className="admin-button admin-button-ghost" onClick={() => setDetailOpen(false)}>
                بستن
              </VibeButton>
              <VibeButton type="button" variant="default" className="admin-button admin-button-primary" onClick={() => setDetailOpen(false)}>
                <ShoppingCart size={15} /> بازگشت به سفارش‌ها
              </VibeButton>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
