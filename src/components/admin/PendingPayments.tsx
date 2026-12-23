'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock, CreditCard, RefreshCw, Loader2 as LucideSpinner, X, Copy } from 'lucide-react';
import { formatToman } from '@/lib/admin/format';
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
      onPaymentVerified();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'پرداخت تأیید نشد. وضعیت سفارش را بررسی کن و دوباره تلاش کن.');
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
      setNotice(body.message ?? 'سفارش‌های منقضی لغو شدند و موجودی‌شان برگشت.');
      await loadPayments();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'لغو سفارش‌های منقضی انجام نشد. دوباره تلاش کن.');
    } finally {
      setCancellingExpired(false);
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
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted, #777b85)' }}>
        <LucideSpinner size={24} style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ marginTop: '0.5rem' }}>در حال دریافت پرداخت‌های در انتظار…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#b91c1c' }}>
        <AlertCircle size={24} style={{ marginBottom: '0.5rem' }} />
        <p>{error}</p>
        <button
          type="button"
          onClick={() => void loadPayments()}
          style={{ marginTop: '1rem', background: 'var(--accent, #bc264b)', color: '#fff', border: 'none', padding: '0.6rem 1.2rem', borderRadius: '6px', cursor: 'pointer' }}
        >
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--muted, #777b85)' }}>
        <CheckCircle2 size={32} style={{ marginBottom: '0.5rem', color: '#16a34a' }} />
        <p>هیچ پرداخت در انتظار تایید یافت نشد.</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 style={{ margin: 0, fontSize: '18px', color: 'var(--ink, #1f2430)' }}>پرداخت‌های در انتظار تایید</h2>
        <button
          type="button"
          onClick={() => void loadPayments()}
          disabled={loading}
          style={{ background: 'var(--accent, #bc264b)', color: '#fff', border: 'none', padding: '0.5rem 1rem', borderRadius: '6px', fontSize: '13px', cursor: loading ? 'not-allowed' : 'pointer' }}
        >
          <RefreshCw size={14} style={{ marginRight: '0.3rem' }} />
          به‌روزرسانی
        </button>
      </div>

      <p style={{ fontSize: '13px', color: 'var(--muted, #777b85)', marginBottom: '1rem' }}>
        {data.length} سفارش با روش کارت به کارت در انتظار تایید هستند.
      </p>

      {notice && (
        <p role="status" style={{ marginBottom: '1rem', padding: '0.7rem 0.9rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', fontSize: '12px', color: '#166534' }}>
          {notice}
        </p>
      )}

      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
        <thead>
          <tr style={{ textAlign: 'right', borderBottom: '2px solid var(--line, #e5e7eb)' }}>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>شماره سفارش</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>مشتری</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>مبلغ</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>مرجع پرداخت</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>فیش</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>مهلت</th>
            <th style={{ padding: '0.75rem', color: 'var(--muted, #777b85)', fontWeight: 600 }}>عملیات</th>
          </tr>
        </thead>
        <tbody>
          {data.map((payment) => {
            const isVerifying = verifying === payment.orderNumber;
            return (
              <tr key={payment.orderNumber} style={{ borderBottom: '1px solid var(--line, #e5e7eb)' }}>
                <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontSize: '12px', color: 'var(--ink, #1f2430)' }}>
                  {payment.orderNumber}
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(payment.orderNumber)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', marginLeft: '0.4rem', color: 'var(--muted, #777b85)' }}
                    title="کپی شماره سفارش"
                  >
                    <Copy size={12} />
                  </button>
                </td>
                <td style={{ padding: '0.75rem', color: 'var(--ink, #1f2430)' }}>
                  <strong>{payment.customerName}</strong><br />
                  <span style={{ fontSize: '11px', color: 'var(--muted, #777b85)' }}>{payment.customerPhone}</span>
                </td>
                <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontWeight: 600, color: 'var(--ink, #1f2430)' }}>
                  {formatToman(payment.totalAmount)}
                </td>
                <td style={{ padding: '0.75rem', fontFamily: 'monospace', fontSize: '11px', color: 'var(--muted, #777b85)' }}>
                  {payment.paymentReference ?? '-'}
                </td>
                <td style={{ padding: '0.75rem', color: 'var(--muted, #777b85)' }}>
                  {payment.receiptUrl ? (
                    <a
                      href={payment.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="مشاهده عکس فیش"
                      style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem', color: 'var(--accent, #bc264b)', textDecoration: 'underline', fontSize: '11px' }}
                    >
                      {/* Only receipt photos kept with the order get an inline thumbnail. */}
                      {receiptImageIdFromUrl(payment.receiptUrl) ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={payment.receiptUrl}
                          alt={`فیش پرداخت ${payment.orderNumber}`}
                          loading="lazy"
                          style={{ width: '64px', height: '64px', objectFit: 'contain', borderRadius: '6px', border: '1px solid var(--line, #e5e7eb)', background: '#fff' }}
                        />
                      ) : null}
                      مشاهده فیش
                    </a>
                  ) : (
                    <span style={{ color: '#9ca3af', fontSize: '11px' }}>وارد نشده</span>
                  )}
                </td>
                <td style={{ padding: '0.75rem', fontSize: '11px', color: payment.isExpired ? '#b91c1c' : 'var(--muted, #777b85)' }}>
                  {payment.isExpired ? 'منقضی شده' : formatExpiry(payment.paymentExpiredAt)}
                </td>
                <td style={{ padding: '0.75rem' }}>
                  <div style={{ display: 'flex', gap: '0.3rem', justifyContent: 'center' }}>
                    {!isVerifying && payment.receiptUrl ? (
                      <button
                        type="button"
                        onClick={() => void verifyPayment(payment.orderNumber, 'approve')}
                        disabled={isVerifying}
                        style={{
                          background: '#16a34a',
                          color: '#fff',
                          border: 'none',
                          padding: '0.4rem 0.8rem',
                          borderRadius: '4px',
                          fontSize: '12px',
                          cursor: isVerifying ? 'not-allowed' : 'pointer',
                        }}
                      >
                        تایید
                      </button>
                    ) : null}
                    {!isVerifying ? (
                      <button
                        type="button"
                        onClick={() => void verifyPayment(payment.orderNumber, 'reject')}
                        disabled={isVerifying}
                        style={{
                          background: '#b91c1c',
                          color: '#fff',
                          border: 'none',
                          padding: '0.4rem 0.8rem',
                          borderRadius: '4px',
                          fontSize: '12px',
                          cursor: isVerifying ? 'not-allowed' : 'pointer',
                        }}
                      >
                        رد
                      </button>
                    ) : (
                      <LucideSpinner size={14} style={{ animation: 'spin 1s linear infinite' }} />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {data.some((p) => p.isExpired) && (
        <div style={{ marginTop: '1rem', padding: '0.75rem', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', fontSize: '12px', color: '#991b1b' }}>
          <Clock size={14} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />
          برخی سفارش‌ها مهلت پرداختشان تمام شده است. با لغو آن‌ها موجودی‌شان به فروشگاه برمی‌گردد.
          <div style={{ marginTop: '0.6rem' }}>
            <button
              type="button"
              onClick={() => void cancelExpired()}
              disabled={cancellingExpired}
              style={{
                background: '#b91c1c',
                color: '#fff',
                border: 'none',
                padding: '0.45rem 0.9rem',
                borderRadius: '4px',
                fontSize: '12px',
                cursor: cancellingExpired ? 'not-allowed' : 'pointer',
              }}
            >
              {cancellingExpired ? 'در حال لغو…' : 'لغو منقضی‌ها و برگشت موجودی'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
