'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Clock, CreditCard, CheckCircle2, AlertCircle, Upload, Copy, Loader2 } from 'lucide-react';
import { formatToman } from '@/lib/iranian/currency';
import { ReceiptUpload } from '@/components/ui/receipt-upload';
import { CardPaymentSection } from '@/components/ui/card-payment';
import { LoadingButton } from '@/components/ui/loading-button';
import { Button as VibeButton } from '@/components/ui/button';
import { FormAlert } from '@/components/ui/form-feedback';
import { cancelLocalOrder, markLocalOrderPaid, readLocalOrders } from '@/lib/client/orders';
import { orderStatusLabel } from '@/lib/admin/order-status';

interface OrderView {
  orderNumber: string;
  status: string;
  statusLabel?: string;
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
    <>
      <VibeButton variant="ghost" size="icon" className="copy-chip" onClick={copy} title={label} aria-label={label}>
        {copied ? <CheckCircle2 size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
      </VibeButton>
      {copied && <span className="copy-chip-note" role="status">کپی شد</span>}
    </>
  );
}

export default function PaymentTrackingPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params?.orderNumber ?? '';

  const [order, setOrder] = useState<OrderView | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading');
  /** True when the order was found in this browser (preview mode) instead of the server. */
  const [localOrder, setLocalOrder] = useState(false);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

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
        setLocalOrder(false);
        setState('not-found');
        return;
      }
      if (!res.ok) throw new Error(body.error ?? 'نتوانستیم وضعیت پرداختت را بگیریم. دوباره تلاش کن.');
      if (body.order) {
        setOrder(body.order as OrderView);
        setLocalOrder(false);
        setState('ready');
        return;
      }
      // Preview mode has no database: the order is kept in this browser.
      if (body.preview) {
        const local = readLocalOrders().find((item) => item.orderNumber === orderNumber);
        if (local) {
          const paid = local.status === 'PAID' || local.status === 'PROCESSING' || local.status === 'SHIPPED' || local.status === 'DELIVERED';
          setOrder({
            orderNumber: local.orderNumber,
            status: local.status,
            statusLabel: orderStatusLabel(local.status),
            isPaid: paid,
            isExpired: false,
            paymentMethod: local.status === 'CANCELLED' ? '' : 'CARD_TO_CARD',
            totalAmount: local.totalToman,
          });
          setLocalOrder(true);
          setState('ready');
          return;
        }
      }
      setOrder(null);
      setLocalOrder(false);
      setState('not-found');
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
  const isFailed = order?.status === 'PAYMENT_FAILED';
  const needsCardStep =
    Boolean(order) && order!.status === 'PENDING_PAYMENT' && !isExpired && order!.paymentMethod !== 'CARD_TO_CARD';
  const canUploadReceipt =
    Boolean(order) &&
    order!.status === 'PENDING_PAYMENT' &&
    order!.paymentMethod === 'CARD_TO_CARD' &&
    !order!.receiptUrl;
  const canCancel =
    Boolean(order) &&
    !isPaid &&
    !order!.receiptUrl &&
    (order!.status === 'PENDING_PAYMENT' || order!.status === 'PAYMENT_FAILED');

  /** Payment finished (or was rejected) on this page: refresh what the shopper sees. */
  const handleStatusChange = (status: 'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED') => {
    if (localOrder && order) {
      if (status === 'PAID') markLocalOrderPaid(order.orderNumber);
    }
    void load();
  };

  const cancelOrder = async () => {
    if (!order || cancelling) return;
    setCancelError('');
    setCancelling(true);
    try {
      if (localOrder) {
        cancelLocalOrder(order.orderNumber);
        setConfirmingCancel(false);
        await load();
        return;
      }
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderNumber)}/cancel`, {
        method: 'POST',
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setCancelError(body.error ?? 'لغو سفارش انجام نشد. دوباره تلاش کن.');
        return;
      }
      setConfirmingCancel(false);
      await load();
    } catch {
      setCancelError('ارتباط با سرور برقرار نشد. دوباره تلاش کن.');
    } finally {
      setCancelling(false);
    }
  };
  const maskedCard = order?.merchantCardPan ?? null;
  const bankName = order?.merchantBankName || 'بانک تجارت';
  const statusText =
    order?.statusLabel ??
    (isPaid
      ? 'پرداخت‌شده'
      : isExpired
        ? 'مهلت پرداخت به پایان رسیده'
        : isFailed
          ? 'پرداخت ناموفق'
          : 'در انتظار تأیید پرداخت');

  if (state === 'loading') {
    return (
      <main id="main" className="section-shell page-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div className="track-page">
          <div className="track-loading">
            <Loader2 size={26} className="spinner" aria-hidden="true" />
            <p>در حال دریافت وضعیت سفارش…</p>
          </div>
        </div>
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main id="main" className="section-shell page-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div className="track-page">
          <div className="track-state is-expired">
            <AlertCircle size={32} aria-hidden="true" />
            <h1>ارتباط با سرور برقرار نشد</h1>
            <p>وضعیت پرداختت را نتوانستیم بگیریم. دوباره تلاش کن یا چند دقیقه بعد برگرد.</p>
            <VibeButton variant="ghost" className="ghost-button" onClick={() => void load()}>تلاش دوباره</VibeButton>
          </div>
        </div>
      </main>
    );
  }

  if (state === 'not-found' || !order) {
    return (
      <main id="main" className="section-shell page-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>پیگیری پرداخت</span>
        </nav>
        <div className="track-page">
          <div className="track-state is-expired">
            <AlertCircle size={32} aria-hidden="true" />
            <h1>سفارشی پیدا نشد</h1>
            <p>
              شماره سفارش <bdi dir="ltr">{orderNumber}</bdi> در سیستم پیدا نشد. شماره را بررسی کن یا سفارش تازه‌ای ثبت کن.
            </p>
            <Link className="primary-button" href="/products">بازدید از فروشگاه</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="section-shell page-shell">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <span>پیگیری پرداخت</span>
      </nav>

      <div className="track-page">
        <header className="track-head">
          <span className={`track-head-icon${isPaid ? ' is-paid' : ''}`}>
            {isPaid ? <CheckCircle2 size={20} aria-hidden="true" /> : <CreditCard size={20} aria-hidden="true" />}
          </span>
          <div>
            <h1>پیگیری سفارش <bdi dir="ltr">{order.orderNumber}</bdi></h1>
            <p>
              {isPaid
                ? 'پرداخت تأیید شد'
                : isExpired
                  ? 'مهلت پرداخت به پایان رسیده'
                  : isFailed
                    ? 'پرداخت قبلی تأیید نشد؛ دوباره پرداخت کن'
                    : 'در انتظار تأیید'}
            </p>
          </div>
        </header>

        <div className="track-grid">
          <div className="track-row">
            <span>وضعیت سفارش</span>
            <strong className={`track-value ${isPaid ? 'is-paid' : isExpired || isFailed ? 'is-expired' : 'is-pending'}`}>
              {statusText}
            </strong>
          </div>

          <div className="track-row">
            <span>مبلغ قابل پرداخت</span>
            <strong className="track-value is-amount">{formatToman(order.totalAmount)}</strong>
          </div>

          {order.paymentReference && (
            <div className="track-row">
              <span>شماره مرجع پرداخت</span>
              <div className="track-value-row">
                <bdi dir="ltr" className="track-mono">{order.paymentReference}</bdi>
                <CopyButton text={order.paymentReference} label="کپی شماره مرجع" />
              </div>
            </div>
          )}
        </div>

        {!isPaid && (isFailed || needsCardStep) && (
          <section className="track-section">
            <h2>{isFailed ? 'پرداخت دوباره' : 'شروع پرداخت'}</h2>
            <p>
              {isFailed
                ? 'پرداخت قبلی تأیید نشد. شماره کارت و نام صاحب کارت را دوباره وارد کن تا شماره کارت مقصد و مهلت تازه بگیری.'
                : 'شماره کارت و نام صاحب کارتت را وارد کن تا شماره کارت مقصد و مهلت پرداخت را بگیری.'}
            </p>
            <CardPaymentSection
              orderNumber={order.orderNumber}
              amountToman={order.totalAmount}
              onStatusChange={handleStatusChange}
            />
          </section>
        )}

        {canCancel && (
          <section className="track-section">
            <h2>لغو سفارش</h2>
            {confirmingCancel ? (
              <>
                <p>سفارش لغو شود؟ موجودی به فروشگاه برمی‌گردد و برای خرید باید سفارش تازه ثبت کنی.</p>
                <FormAlert>{cancelError}</FormAlert>
                <div className="track-cancel-actions">
                  <LoadingButton
                    type="button"
                    className="ghost-button"
                    loading={cancelling}
                    loadingText="در حال لغو..."
                    onClick={() => void cancelOrder()}
                  >
                    بله، سفارش لغو شود
                  </LoadingButton>
                  <VibeButton
                    variant="ghost"
                    size="sm"
                    type="button"
                    className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100"
                    disabled={cancelling}
                    onClick={() => {
                      setConfirmingCancel(false);
                      setCancelError('');
                    }}
                  >
                    بی‌خیال
                  </VibeButton>
                </div>
              </>
            ) : (
              <>
                <p>اگر منصرف شدی، قبل از تأیید پرداخت می‌توانی سفارش را لغو کنی.</p>
                <FormAlert>{cancelError}</FormAlert>
                <VibeButton
                  variant="ghost"
                  className="ghost-button"
                  onClick={() => {
                    setCancelError('');
                    setConfirmingCancel(true);
                  }}
                >
                  لغو سفارش
                </VibeButton>
              </>
            )}
          </section>
        )}

        {order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'CARD_TO_CARD' && !order.receiptUrl && (
          <section className="track-section">
            <h2>واریز به شماره کارت</h2>
            <div className="track-card-box">
              <p className="track-card-bank">{bankName}</p>
              <div className="track-card-pan">
                <span>{maskedCard}</span>
                {maskedCard && <CopyButton text={maskedCard} label="کپی شماره کارت" />}
              </div>
              {order.paymentExpiredAt && (
                <p className="track-expiry">
                  <Clock size={13} aria-hidden="true" />
                  مهلت پرداخت تا {formatInstant(order.paymentExpiredAt)}
                </p>
              )}
            </div>
          </section>
        )}

        {canUploadReceipt && (
          <section className="track-section">
            <h2>ثبت فیش پرداخت</h2>
            <p>بعد از واریز مبلغ، لینک فیش و شماره پیگیری بانکی را ثبت کن تا سفارشت تأیید شود.</p>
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
          <section className="track-section">
            <div className="pay-state is-wait">
              <Upload size={17} aria-hidden="true" />
              <div>
                <strong>فیش پرداختت ثبت شد</strong>
                <p>
                  فیش در انتظار بررسی تیم هاون است.
                  {order.receiptReference && <> مرجع بانکی: <bdi dir="ltr">{order.receiptReference}</bdi></>}
                </p>
              </div>
            </div>
          </section>
        )}

        {isPaid && (
          <section className="track-section">
            <div className="track-state is-success">
              <CheckCircle2 size={36} aria-hidden="true" />
              <h2>پرداخت تأیید شد</h2>
              <p>سفارشت پرداخت شد و در حال آماده‌سازی است.</p>
              {order.paidAt && <p className="track-state-meta">زمان تأیید: {formatInstant(order.paidAt)}</p>}
            </div>
          </section>
        )}

        {isExpired && !isPaid && (
          <section className="track-section">
            <div className="track-state is-expired">
              <AlertCircle size={36} aria-hidden="true" />
              <h2>مهلت پرداخت به پایان رسیده</h2>
              <p>برای خرید دوباره، سفارش تازه‌ای ثبت کن.</p>
              <Link className="primary-button" href="/products">ادامه خرید</Link>
            </div>
          </section>
        )}

        <p className="track-foot">
          <Link href="/products">بازدید از فروشگاه</Link>
        </p>
      </div>
    </main>
  );
}
