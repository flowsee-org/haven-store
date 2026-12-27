'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, CreditCard, RefreshCw } from '@/components/ui/hugeicons';
import { formatToman } from '@/lib/admin/format';
import { Button as VibeButton } from '@/components/ui/button';
import {
  AdminErrorState,
  EmptyState,
  Spinner,
} from '@/components/admin/admin-primitives';
import { toast } from '@/components/vibe/toast';
import { receiptImageIdFromUrl } from '@/lib/receipts/image';

interface PendingPayment {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  totalAmount: number;
  paymentReference: string | null;
  merchantCardPan: string | null;
  receiptUrl: string | null;
  receiptReference: string | null;
  paymentExpiredAt: string | null;
  createdAt: string;
  isExpired: boolean;
}

interface PendingPaymentsProps {
  onUnauthorized: () => void;
  onPaymentVerified: () => void;
}

export function PendingPayments({ onUnauthorized, onPaymentVerified }: PendingPaymentsProps) {
  const [data, setData] = useState<PendingPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState<string | null>(null); // orderNumber being verified
  const [cancellingExpired, setCancellingExpired] = useState(false);
  const [notice, setNotice] = useState('');
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/payments/pending', {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? 'پرداخت‌های در انتظار دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
      setData(body.orders ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'پرداخت‌های در انتظار دریافت نشدند. اتصال را بررسی کن و دوباره تلاش کن.');
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const verifyPayment = async (orderNumber: string, action: 'approve' | 'reject') => {
    setVerifying(orderNumber);
    try {
      const res = await fetch('/api/admin/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, action }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) throw new Error(body.error ?? 'پرداخت تأیید نشد. وضعیت سفارش را بررسی کن و دوباره تلاش کن.');
      setData((current) => current.filter((p) => p.orderNumber !== orderNumber));
      toast({
        tone: action === 'approve' ? 'success' : 'info',
        title: action === 'approve' ? 'پرداخت تأیید شد' : 'پرداخت رد شد',
        description: `سفارش ${orderNumber} بررسی و به‌روزرسانی شد.`,
      });
      onPaymentVerified();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'پرداخت تأیید نشد. وضعیت سفارش را بررسی کن و دوباره تلاش کن.';
      toast({ tone: 'error', title: 'تأیید پرداخت انجام نشد', description: message });
    } finally {
      setVerifying(null);
    }
  };

  const cancelExpired = async () => {
    setCancellingExpired(true);
    setNotice('');
    try {
      const res = await fetch('/api/admin/payments/cancel-expired', { method: 'POST' });
      const body = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      if (!res.ok) {
        throw new Error(body.error ?? 'لغو سفارش‌های منقضی انجام نشد. دوباره تلاش کن.');
      }
      const message = body.message ?? 'سفارش‌های منقضی لغو شدند و موجودی‌شان برگشت.';
      setNoticeTone('success');
      setNotice(message);
      toast({ tone: 'success', title: 'سفارش‌های منقضی لغو شدند', description: message });
      await loadPayments();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'لغو سفارش‌های منقضی انجام نشد. دوباره تلاش کن.';
      setNoticeTone('error');
      setNotice(message);
      toast({ tone: 'error', title: 'لغو سفارش‌های منقضی انجام نشد', description: message });
    } finally {
      setCancellingExpired(false);
    }
  };

  const copyOrderNumber = async (orderNumber: string) => {
    try {
      await navigator.clipboard.writeText(orderNumber);
      toast({ tone: 'success', title: 'کپی شد', description: `شماره سفارش ${orderNumber}` });
    } catch {
      toast({ tone: 'error', title: 'کپی انجام نشد', description: 'مرورگر اجازهٔ دسترسی به حافظه را نداد.' });
    }
  };

  const formatExpiry = (dateString: string | null) => {
    if (!dateString) return '-';
    return new Date(dateString).toLocaleString('fa-IR', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <section className="admin-panel admin-pending-panel" aria-busy="true">
        <div className="admin-pending-loading">
          <Spinner size={22} />
          <span>در حال دریافت پرداخت‌های در انتظار…</span>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="admin-panel admin-pending-panel">
        <AdminErrorState message={error} onRetry={() => void loadPayments()} compact />
      </section>
    );
  }

  return (
    <section className="admin-panel admin-pending-panel">
      <div className="admin-panel-head admin-panel-head-wrap">
        <div className="admin-pending-title">
          <span className="admin-pending-icon" aria-hidden="true">
            <CreditCard size={18} />
          </span>
          <div>
            <h2>پرداخت‌های در انتظار تایید</h2>
            <p>
              {data.length > 0
                ? `${data.length.toLocaleString('fa-IR')} سفارش با روش کارت به کارت در انتظار تایید هستند.`
                : 'در حال حاضر سفارشی در انتظار تایید فیش نیست.'}
            </p>
          </div>
        </div>
        <VibeButton
          variant="ghost"
          type="button"
          className="admin-button admin-button-ghost"
          onClick={() => void loadPayments()}
          disabled={loading}
        >
          <RefreshCw size={14} />
          به‌روزرسانی
        </VibeButton>
      </div>

      {notice && (
        <div className={`admin-notice admin-pending-notice ${noticeTone === 'error' ? 'is-error' : ''}`} role="status">
          <span>
            <CheckCircle2 size={15} /> {notice}
          </span>
          <VibeButton variant="ghost" size="sm" onClick={() => setNotice('')}>
            بستن
          </VibeButton>
        </div>
      )}

      {data.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="هیچ پرداخت در انتظار تایید یافت نشد"
          description="وقتی مشتری عکس فیش کارت‌به‌کارت را ثبت کند، اینجا برای بررسی نمایش داده می‌شود."
        />
      ) : (
        <div className="admin-table-wrap admin-pending-table-wrap">
          <table className="admin-orders-table admin-pending-table">
            <thead>
              <tr>
                <th>شماره سفارش</th>
                <th>مشتری</th>
                <th>مبلغ</th>
                <th>مرجع پرداخت</th>
                <th>فیش</th>
                <th>مهلت</th>
                <th>عملیات</th>
              </tr>
            </thead>
            <tbody>
              {data.map((payment) => {
                const isVerifying = verifying === payment.orderNumber;
                return (
                  <tr key={payment.orderNumber}>
                    <td>
                      <span className="admin-pending-order">
                        <bdi dir="ltr">{payment.orderNumber}</bdi>
                        <VibeButton
                          variant="ghost"
                          size="icon"
                          type="button"
                          className="admin-icon-button"
                          onClick={() => void copyOrderNumber(payment.orderNumber)}
                          aria-label="کپی شماره سفارش"
                          title="کپی شماره سفارش"
                        >
                          <Copy size={13} />
                        </VibeButton>
                      </span>
                    </td>
                    <td>
                      <span className="admin-customer-cell">
                        <strong>{payment.customerName}</strong>
                        <small dir="ltr">{payment.customerPhone}</small>
                      </span>
                    </td>
                    <td>
                      <span className="admin-price">{formatToman(payment.totalAmount)}</span>
                    </td>
                    <td>
                      <bdi className="admin-pending-ref" dir="ltr">{payment.paymentReference ?? '-'}</bdi>
                    </td>
                    <td>
                      {payment.receiptUrl ? (
                        <a
                          href={payment.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="مشاهده عکس فیش"
                          className="admin-receipt-link"
                        >
                          {/* Only receipt photos kept with the order get an inline thumbnail. */}
                          {receiptImageIdFromUrl(payment.receiptUrl) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={payment.receiptUrl}
                              alt={`فیش پرداخت ${payment.orderNumber}`}
                              loading="lazy"
                              className="admin-receipt-thumb"
                            />
                          ) : null}
                          <span>مشاهده فیش</span>
                        </a>
                      ) : (
                        <span className="admin-muted">وارد نشده</span>
                      )}
                    </td>
                    <td>
                      {payment.isExpired ? (
                        <span className="order-status red">
                          <i aria-hidden="true" />
                          منقضی شده
                        </span>
                      ) : (
                        <span className="admin-date-cell">
                          <Clock size={12} aria-hidden="true" />
                          {formatExpiry(payment.paymentExpiredAt)}
                        </span>
                      )}
                    </td>
                    <td>
                      <div className="admin-row-actions admin-pending-actions">
                        {!isVerifying && payment.receiptUrl ? (
                          <VibeButton
                            variant="default"
                            size="sm"
                            type="button"
                            className="admin-button admin-button-primary admin-button-sm"
                            onClick={() => void verifyPayment(payment.orderNumber, 'approve')}
                            disabled={isVerifying}
                          >
                            <CheckCircle2 size={13} /> تایید
                          </VibeButton>
                        ) : null}
                        {!isVerifying ? (
                          <VibeButton
                            variant="destructive"
                            size="sm"
                            type="button"
                            className="admin-button admin-button-danger admin-button-sm"
                            onClick={() => void verifyPayment(payment.orderNumber, 'reject')}
                            disabled={isVerifying}
                          >
                            رد
                          </VibeButton>
                        ) : (
                          <span className="admin-pending-verifying">
                            <Spinner size={15} />
                            در حال بررسی…
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data.some((p) => p.isExpired) && (
        <div className="admin-expired-note">
          <span className="admin-expired-icon" aria-hidden="true">
            <Clock size={16} />
          </span>
          <div>
            <strong>برخی سفارش‌ها مهلت پرداختشان تمام شده است.</strong>
            <p>با لغو آن‌ها موجودی‌شان به فروشگاه برمی‌گردد.</p>
          </div>
          <VibeButton
            variant="destructive"
            size="sm"
            type="button"
            className="admin-button admin-button-danger admin-button-sm"
            onClick={() => void cancelExpired()}
            disabled={cancellingExpired}
            aria-busy={cancellingExpired}
          >
            {cancellingExpired ? <Spinner size={14} /> : <RefreshCw size={14} />}
            {cancellingExpired ? 'در حال لغو…' : 'لغو منقضی‌ها و برگشت موجودی'}
          </VibeButton>
        </div>
      )}
    </section>
  );
}
