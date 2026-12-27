'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Phone,
  RefreshCw,
  Search,
  UserRound,
  Users,
  X,
} from '@/components/ui/hugeicons';
import type { CustomerListResponse } from '@/components/admin/types';
import {
  AdminErrorState,
  EmptyState,
  Pagination,
  Spinner,
  StatusBadge,
  TableSkeleton,
} from '@/components/admin/admin-primitives';
import { formatNumber, formatToman } from '@/lib/admin/format';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button as VibeButton } from '@/components/ui/button';

export function CustomersTab({
  query,
  onQueryChange,
  onUnauthorized,
  onViewOrders,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  onUnauthorized: () => void;
  onViewOrders: (phone: string) => void;
}) {
  const [data, setData] = useState<CustomerListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadCustomers = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: String(pageSize),
        });
        if (query.trim()) params.set('q', query.trim());

        const response = await fetch(`/api/admin/customers?${params.toString()}`, {
          cache: 'no-store',
          signal,
        });
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error ?? 'مشتری‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
        setData(body);
        if (body.page && body.page !== page) setPage(body.page);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'مشتری‌ها دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page, pageSize, query, onUnauthorized]
  );

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void loadCustomers(controller.signal);
    }, query.trim() ? 350 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [loadCustomers, query]);

  useEffect(() => {
    setPage(1);
  }, [query, pageSize]);

  return (
    <div className="admin-customers-tab">
      <div className="admin-page-heading">
        <div>
          <span className="admin-eyebrow">مدیریت مشتریان</span>
          <h1>مشتریان</h1>
          <p>مشتریان فروشگاه، تعداد سفارش و مجموع خریدشان را ببین.</p>
        </div>
        <VibeButton variant="ghost" className="admin-button admin-button-ghost" onClick={() => void loadCustomers()} disabled={loading}>
          {loading ? <Spinner size={15} /> : <RefreshCw size={15} />}
          به‌روزرسانی
        </VibeButton>
      </div>

      {data && (
        <div className="admin-mini-stats">
          <div>
            <span>کل مشتریان</span>
            <strong>{formatNumber(data.summary.totalCustomers)}</strong>
          </div>
          <div>
            <span>مشتریان بازخرید</span>
            <strong>{formatNumber(data.summary.repeatCustomers)}</strong>
          </div>
          <div className="paid">
            <span>مجموع خرید پرداخت‌شده</span>
            <strong>{formatToman(data.summary.totalSpent)}</strong>
          </div>
          <div>
            <span>کل سفارش‌ها</span>
            <strong>{formatNumber(data.summary.totalOrders)}</strong>
          </div>
        </div>
      )}

      <section className="admin-panel admin-orders-panel">
        <div className="admin-panel-head admin-panel-head-wrap">
          <div>
            <h2>لیست مشتریان {data ? `(${formatNumber(data.total)})` : ''}</h2>
            <p>هر مشتری بر اساس شماره موبایل یکتا شناسایی می‌شود.</p>
          </div>
          <div className="admin-toolbar">
            <label className="admin-search-field">
              <Search size={15} aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="نام، موبایل یا شماره سفارش…"
                aria-label="جستجوی مشتری"
              />
              {query && (
                <VibeButton variant="ghost" size="icon" className="admin-search-clear" type="button" onClick={() => onQueryChange('')} aria-label="پاک کردن جستجو">
                  <X size={14} />
                </VibeButton>
              )}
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
          <AdminErrorState message={error} onRetry={() => void loadCustomers()} compact />
        ) : (
          <>
            <div className="admin-table-wrap" aria-busy={loading}>
              <table className="admin-orders-table admin-customers-table">
                <thead>
                  <tr>
                    <th>مشتری</th>
                    <th>موبایل</th>
                    <th>تعداد سفارش</th>
                    <th>مجموع خرید</th>
                    <th>آخرین سفارش</th>
                    <th>وضعیت آخرین سفارش</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && !data ? (
                    <TableSkeleton rows={6} cols={7} />
                  ) : data?.customers.length ? (
                    data.customers.map((customer) => (
                      <tr key={customer.phone}>
                        <td>
                          <span className="order-customer-avatar">{customer.name[0]}</span>
                          <span className="admin-customer-cell">
                            <strong>{customer.name}</strong>
                            <small>از {customer.firstOrderDate}</small>
                          </span>
                        </td>
                        <td>
                          <a href={`tel:${customer.phone}`} className="admin-phone-link" dir="ltr">
                            <Phone size={12} /> {customer.phone}
                          </a>
                        </td>
                        <td>
                          <span className="admin-count-badge">{formatNumber(customer.orderCount)}</span>
                          {customer.paidOrderCount > 0 && (
                            <small className="admin-stock-variants">
                              {formatNumber(customer.paidOrderCount)} پرداخت‌شده
                            </small>
                          )}
                        </td>
                        <td>
                          <span className="admin-price">{formatToman(customer.totalSpent)}</span>
                          {customer.averageOrder > 0 && (
                            <small className="admin-stock-variants">
                              میانگین {formatToman(customer.averageOrder)}
                            </small>
                          )}
                        </td>
                        <td>
                          <span className="admin-date-cell">
                            <UserRound size={12} aria-hidden="true" />
                            {customer.lastOrderDate}
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={customer.lastStatusCode} label={customer.lastStatusLabel} />
                        </td>
                        <td>
                          <VibeButton
                            variant="ghost"
                            size="sm"
                            className="admin-button admin-button-ghost admin-button-sm"
                            onClick={() => onViewOrders(customer.phone)}
                          >
                            سفارش‌ها <ArrowLeft size={13} />
                          </VibeButton>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7}>
                        <EmptyState
                          icon={Users}
                          title="مشتری‌ای پیدا نشد"
                          description={
                            query
                              ? 'عبارت جستجو را تغییر بده یا پاک کن.'
                              : 'با ثبت اولین سفارش، مشتریان اینجا نمایش داده می‌شوند.'
                          }
                          action={
                            query ? (
                              <VibeButton
                                variant="ghost"
                                className="admin-button admin-button-ghost"
                                onClick={() => onQueryChange('')}
                              >
                                پاک کردن جستجو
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
    </div>
  );
}
