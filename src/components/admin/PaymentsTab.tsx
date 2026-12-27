'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  RefreshCw,
  Wallet,
} from '@/components/ui/hugeicons';
import type { DashboardData, OrderListResponse } from '@/components/admin/types';
import {
  AdminErrorState,
  EmptyState,
  Pagination,
  Spinner,
  StatusBadge,
  TableSkeleton,
} from '@/components/admin/admin-primitives';
import { formatNumber, formatPercent, formatToman } from '@/lib/admin/format';
import { PendingPayments } from '@/components/admin/PendingPayments';
import { Button as VibeButton } from '@/components/ui/button';
import { Select } from '@/components/ui/select';

const METHOD_COLORS = ['var(--admin-accent)', '#9bc8bb', '#e8c77f', '#b5a2dd', '#dc8e9e'];

export function PaymentsTab({
  paymentMethods,
  rangeLabel,
  onUnauthorized,
  onPaymentVerified,
}: {
  paymentMethods: DashboardData['paymentMethods'];
  rangeLabel: string;
  onUnauthorized: () => void;
  onPaymentVerified: () => void;
}) {
  const [data, setData] = useState<OrderListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadPayments = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          paid: 'true',
          page: String(page),
          pageSize: String(pageSize),
        });
        const response = await fetch(`/api/admin/orders?${params.toString()}`, {
          cache: 'no-store',
          signal,
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error ?? 'پرداخت‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
        setData(body);
        if (body.page && body.page !== page) setPage(body.page);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'پرداخت‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, pageSize, onUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPayments(controller.signal);
    return () => controller.abort();
  }, [loadPayments]);

  const totalAmount = data?.summary.paidAmount ?? 0;
  const totalCount = data?.summary.paidCount ?? 0;
  const average = totalCount ? Math.round(totalAmount / totalCount) : 0;

  return (
    <div className="admin-payments-tab">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">گزارش مالی</span>
          <h1>پرداخت‌ها</h1>
          <p>تراکنش‌های موفق، روش‌های پرداخت و میانگین سبد خرید.</p>
        </div>
        <VibeButton type="button" variant="ghost" className="admin-button admin-button-ghost" onClick={() => void loadPayments()} disabled={loading}>
          {loading ? <Spinner size={15} /> : <RefreshCw size={15} />}
          به‌روزرسانی
        </VibeButton>
      </div>

      <div className="admin-mini-stats">
        <div className="paid">
          <span>کل پرداخت‌شده</span>
          <strong>{formatToman(totalAmount)}</strong>
        </div>
        <div>
          <span>تعداد تراکنش موفق</span>
          <strong>{formatNumber(totalCount)}</strong>
        </div>
        <div>
          <span>میانگین هر پرداخت</span>
          <strong>{formatToman(average)}</strong>
        </div>
      </div>

      <section className="admin-panel admin-payment-methods-panel">
        <div className="admin-panel-head">
          <div>
            <h2>سهم روش‌های پرداخت</h2>
            <p>بر اساس مبلغ پرداخت‌شده در {rangeLabel}</p>
          </div>
          <span className="admin-range-note">
            <CalendarDays size={14} /> {rangeLabel}
          </span>
        </div>
        {paymentMethods.length ? (
          <div className="admin-method-grid">
            {paymentMethods.map((method, index) => (
              <article key={method.key} className="admin-method-card">
                <span
                  className="admin-method-icon"
                  style={{ background: METHOD_COLORS[index % METHOD_COLORS.length] }}
                >
                  <Wallet size={16} />
                </span>
                <div>
                  <strong>{method.name}</strong>
                  <small>{formatNumber(method.count)} تراکنش</small>
                </div>
                <div className="admin-method-amount">
                  <strong>{formatToman(method.amount)}</strong>
                  <small>{formatPercent(method.percent)} از فروش</small>
                </div>
                <span className="admin-method-bar">
                  <i
                    style={{
                      width: `${Math.min(100, Math.max(0, method.percent))}%`,
                      background: METHOD_COLORS[index % METHOD_COLORS.length],
                    }}
                  />
                </span>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={CreditCard}
            title="پرداخت موفقی در این دوره ثبت نشده است"
            description="با ثبت اولین پرداخت، گزارش روش‌های پرداخت اینجا نمایش داده می‌شود."
          />
        )}
      </section>

      <section className="admin-panel admin-orders-panel">
        <div className="admin-panel-head admin-panel-head-wrap">
          <div>
            <h2>آخرین پرداخت‌های موفق</h2>
            <p>سفارش‌هایی که وضعیت پرداخت‌شده دارند.</p>
          </div>
          <div className="admin-toolbar">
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
          <AdminErrorState message={error} onRetry={() => void loadPayments()} compact />
        ) : (
          <>
            <div className="admin-table-wrap" aria-busy={loading}>
              <table className="admin-orders-table">
                <thead>
                  <tr>
                    <th>شماره سفارش</th>
                    <th>مشتری</th>
                    <th>مبلغ</th>
                    <th>روش پرداخت</th>
                    <th>وضعیت</th>
                    <th>تاریخ ثبت</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !data ? (
                    <TableSkeleton rows={6} cols={6} />
                  ) : data?.orders.length ? (
                    data.orders.map((order) => (
                      <tr key={order.id}>
                        <td className="order-id">{order.id}</td>
                        <td>
                          <span className="order-customer-avatar">{order.customer[0]}</span>
                          <span className="admin-customer-cell">
                            <strong>{order.customer}</strong>
                            <small>{order.phone}</small>
                          </span>
                        </td>
                        <td>{formatToman(order.amount)}</td>
                        <td>
                          <span className="admin-payment-method-cell">
                            <CreditCard size={13} /> {order.paymentMethod}
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={order.statusCode} label={order.status} />
                        </td>
                        <td>{order.date}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <EmptyState
                          icon={CheckCircle2}
                          title="پرداخت موفقی ثبت نشده است"
                          description="بعد از پرداخت اولین سفارش، تراکنش‌ها اینجا نمایش داده می‌شوند."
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

      <PendingPayments
        onUnauthorized={onUnauthorized}
        onPaymentVerified={onPaymentVerified}
      />
    </div>
  );
}
