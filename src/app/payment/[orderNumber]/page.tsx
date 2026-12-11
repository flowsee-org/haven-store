'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Clock, CreditCard, CheckCircle2, AlertCircle, Upload, Copy, Loader2 } from 'lucide-react';
import { formatToman } from '@/lib/iranian/currency';
import { ReceiptUpload } from '@/components/ui/receipt-upload';

interface OrderView {
  orderNumber: string;
  status: string;
  isPaid?: boolean;
  isExpired?: boolean;
  paymentMethod: string;
  totalAmount: number;
  paymentReference?: string | null;
  merchantCardPan?: string | null;
  merchantBankName?: string | null;
  receiptUrl?: string | null;
  receiptReference?: string | null;
  paymentExpiredAt?: string | null;
  paidAt?: string | null;
}

function formatInstant(value: string | null | undefined) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString('fa-IR', {
      timeZone: 'Asia/Tehran',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      style={{ background: 'none', border: '1px solid var(--line, #e5e7eb)', borderRadius: '6px', padding: '0.4rem', cursor: 'pointer', color: 'var(--muted, #777b85)' }}
      title={label}
      aria-label={label}
    >
      <Copy size={14} />
      {copied && <span role="status" style={{ fontSize: '11px', marginLeft: '0.4rem', color: '#15803d' }}>کپی شد</span>}
    </button>
  );
}

export default function PaymentTrackingPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params?.orderNumber ?? '';

  const [order, setOrder] = useState<OrderView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading');

  const load = useCallback(async (signal?: AbortSignal) => {
    setState('loading');
    try {
      const res = await fetch(`/api/payment/track/${encodeURIComponent(orderNumber)}`, {
        cache: 'no-store',
        signal,
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 404) {
        setOrder(null);
        setState('not-found');
        return;
      }
      if (!res.ok) throw new Error(body.error ?? 'نتوانستیم وضعیت پرداختت رو بگیریم. دوباره تلاش کن.');
      if (!body.order) {
        setOrder(null);
        setState('not-found');
        return;
      }
      setOrder(body.order as OrderView);
      setState('ready');
    } catch {
      if (signal?.aborted) return;
      setOrder(null);
      setState('error');
    }
  }, [orderNumber]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const isPaid = order?.status === 'PAID' || Boolean(order?.isPaid);
  const isExpired = Boolean(order?.isExpired);
  const canUploadReceipt = Boolean(order) && !isPaid && !isExpired && order!.paymentMethod === 'CARD_TO_CARD';
  const maskedCard = order?.merchantCardPan ?? null;
  const bankName = order?.merchantBankName || 'بانک تجارت';

  if (state === 'loading') {
    return (
      <main className="section-shell page-shell" style={{ maxWidth: '600px', margin: '0 auto' }}>
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div style={{ display: 'grid', placeItems: 'center', gap: '0.75rem', padding: '4rem 1rem', color: 'var(--muted, #777b85)' }}>
          <Loader2 size={26} className="spinner" aria-hidden="true" />
          <p style={{ margin: 0, fontSize: '14px' }}>در حال دریافت وضعیت سفارش…</p>
        </div>
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main className="section-shell page-shell" style={{ maxWidth: '600px', margin: '0 auto' }}>
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div style={{ display: 'grid', placeItems: 'center', gap: '0.75rem', padding: '3rem 1rem', textAlign: 'center' }}>
          <AlertCircle size={32} style={{ color: '#b91c1c' }} aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: '18px' }}>ارتباط با سرور برقرار نشد</h1>
          <p style={{ margin: 0, color: 'var(--muted, #777b85)', fontSize: '14px' }}>
            وضعیت پرداختت را نتوانستیم بگیریم. دوباره تلاش کن یا چند دقیقه بعد برگرد.
          </p>
          <button type="button" className="primary-button" onClick={() => void load()}>تلاش دوباره</button>
        </div>
      </main>
    );
  }

  if (state === 'not-found' || !order) {
    return (
      <main className="section-shell page-shell" style={{ maxWidth: '600px', margin: '0 auto' }}>
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div style={{ display: 'grid', placeItems: 'center', gap: '0.75rem', padding: '3rem 1rem', textAlign: 'center' }}>
          <AlertCircle size={32} style={{ color: '#b91c1c' }} aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: '18px' }}>سفارشی پیدا نشد</h1>
          <p style={{ margin: 0, color: 'var(--muted, #777b85)', fontSize: '14px' }}>
            شماره سفارش <bdi dir="ltr">{orderNumber}</bdi> در سیستم یافت نشد. لطفاً شماره سفارش را چک کن یا دوباره صادرش کن.
          </p>
          <Link className="primary-button" href="/products">بازدید از فروشگاه</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="section-shell page-shell" style={{ maxWidth: '600px', margin: '0 auto' }}>
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <span>پیگیری پرداخت</span>
      </nav>

      <div className="tracking-page">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
          <span
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              display: 'grid',
              placeItems: 'center',
              background: isPaid ? '#f0fdf4' : '#fef3f4',
              color: isPaid ? '#15803d' : '#991b1b',
            }}
          >
            {isPaid ? <CheckCircle2 size={20} /> : <CreditCard size={20} />}
          </span>
          <div>
            <h1 style={{ margin: 0, fontSize: '20px', color: 'var(--ink, #1f2430)' }}>
              پیگیری سفارش {order.orderNumber}
            </h1>
            <p style={{ margin: '0.25rem 0 0 0', color: 'var(--muted, #777b85)', fontSize: '14px' }}>
              {isPaid ? 'پرداخت تأیید شد' : isExpired ? 'مهلت پرداخت به پایان رسیده' : 'در انتظار تأیید'}
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ padding: '1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
            <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: 'var(--muted, #777b85)' }}>وضعیت سفارش</p>
            <span style={{ fontWeight: 600, fontSize: '15px', color: isPaid ? '#15803d' : isExpired ? '#b91c1c' : '#a16207' }}>
              {isPaid ? (
                <><span aria-hidden="true">✅</span> پرداخت‌شده و در حال آماده‌سازی</>
              ) : isExpired ? (
                <><span aria-hidden="true">⏳</span> مهلت پرداخت به پایان رسیده</>
              ) : (
                <><span aria-hidden="true">⏳</span> در انتظار تأیید پرداخت</>
              )}
            </span>
          </div>

          <div style={{ padding: '1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
            <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: 'var(--muted, #777b85)' }}>مبلغ قابل پرداخت</p>
            <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '18px', color: 'var(--ink, #1f2430)' }}>
              {formatToman(order.totalAmount)}
            </span>
          </div>

          {order.paymentReference && (
            <div style={{ padding: '1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: 'var(--muted, #777b85)' }}>شماره مرجع پرداخت</p>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <span style={{ fontFamily: 'monospace', fontSize: '13px', color: 'var(--ink, #1f2430)' }}>{order.paymentReference}</span>
                <CopyButton text={order.paymentReference} label="کپی شماره مرجع" />
              </div>
            </div>
          )}
        </div>

        {!isPaid && order.paymentMethod === 'CARD_TO_CARD' && (
          <section style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '16px', margin: '0 0 0.75rem 0', color: 'var(--ink, #1f2430)' }}>
              واریز به شماره کارت
            </h2>
            <div style={{ padding: '1rem', borderRadius: '10px', background: '#fef3f4', border: '1px solid #fecaca' }}>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: '#991b1b', fontWeight: 600 }}>
                {bankName}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace', fontSize: '16px', color: '#991b1b', fontWeight: 600, letterSpacing: '0.05em' }}>
                <span>{maskedCard}</span>
              </div>
              {order.paymentExpiredAt && (
                <p style={{ margin: '0.75rem 0 0 0', fontSize: '12px', color: '#b91c1c' }}>
                  <Clock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  مهلت پرداخت تا{' '}
                  <span style={{ fontWeight: 600 }}>{formatInstant(order.paymentExpiredAt)}</span>
                </p>
              )}
            </div>
          </section>
        )}

        {canUploadReceipt && (
          <section style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '16px', margin: '0 0 0.75rem 0', color: 'var(--ink, #1f2430)' }}>
              آپلود فیش پرداخت
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--muted, #777b85)', marginBottom: '0.75rem' }}>
              بعد از واریز مبلغ، لینک فیش و شماره پیگیری بانکی رو آپلود کن تا سفارشت تأیید بشه.
            </p>
            <ReceiptUpload
              orderNumber={order.orderNumber}
              amountToman={order.totalAmount}
              merchantCardPan={maskedCard ?? undefined}
              paymentExpiredAt={order.paymentExpiredAt ?? undefined}
              onUploaded={() => void load()}
            />
          </section>
        )}

        {order.receiptUrl && !isPaid && (
          <section style={{ marginBottom: '1.5rem', padding: '1rem', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fcd34d' }}>
            <p style={{ margin: 0, fontSize: '13px', color: '#a16207' }}>
              <Upload size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              فیش پرداختت آپلود شد و در انتظار بررسی تیم هاونه.
              {order.receiptReference && (
                <span style={{ marginLeft: '0.5rem', fontSize: '12px', color: '#713f12' }}>
                  (مرجع بانک: {order.receiptReference})
                </span>
              )}
            </p>
          </section>
        )}

        {isPaid && (
          <section style={{ padding: '1.5rem', borderRadius: '16px', background: '#f0fdf4', border: '1px solid #bbf7d0', textAlign: 'center' }}>
            <CheckCircle2 size={40} style={{ color: '#16a34a', marginBottom: '1rem' }} />
            <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '20px', color: '#15803d' }}>پرداخت تأیید شد</h2>
            <p style={{ margin: '0 0 1rem 0', color: '#15803d', fontSize: '14px' }}>
              سفارشت با موفقیت پرداخت شد و در حال آماده‌سازی است.
            </p>
            {order.paidAt && (
              <p style={{ margin: 0, fontSize: '12px', color: '#15803d' }}>
                زمان تأیید:{' '}
                {formatInstant(order.paidAt)}
              </p>
            )}
          </section>
        )}

        {isExpired && !isPaid && (
          <section style={{ padding: '1.5rem', borderRadius: '16px', background: '#fef2f2', border: '1px solid #fecaca', textAlign: 'center' }}>
            <AlertCircle size={40} style={{ color: '#b91c1c', marginBottom: '1rem' }} />
            <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '20px', color: '#b91c1c' }}>مهلت پرداخت به پایان رسیده</h2>
            <p style={{ margin: '0 0 1rem 0', color: '#b91c1c', fontSize: '14px' }}>
              مهلت پرداخت به پایان رسیده. برای خرید دوباره، سفارش جدیدی ثبت کن.
            </p>
            <Link
              href="/products"
              style={{ display: 'inline-block', background: '#b91c1c', color: '#fff', padding: '0.75rem 1.5rem', borderRadius: '8px', textDecoration: 'none', fontWeight: 600 }}
            >
              ادامه خرید
            </Link>
          </section>
        )}

        <div style={{ marginTop: '2rem', textAlign: 'center' }}>
          <Link href="/products" style={{ color: 'var(--accent, #bc264b)', textDecoration: 'none', fontSize: '14px' }}>
            بازدید از فروشگاه →
          </Link>
        </div>
      </div>
    </main>
  );
}
