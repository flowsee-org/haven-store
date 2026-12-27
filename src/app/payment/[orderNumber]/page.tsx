'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  Upload,
} from '@/components/ui/hugeicons';
import { formatToman } from '@/lib/iranian/currency';
import { ReceiptUpload } from '@/components/ui/receipt-upload';
import { CardPaymentSection } from '@/components/ui/card-payment';
import { VibeExpandCard } from '@/components/vibe/expandable';
import { VibeToaster, toast } from '@/components/vibe/toast';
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
      toast({ tone: 'success', title: 'کپی شد', description: label });
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      toast({ tone: 'error', title: 'کپی انجام نشد', description: 'مرورگر اجازهٔ دسترسی به حافظه را نداد.' });
    }
  };
  return (
    <button
      type="button"
      className={`vk-copy-btn${copied ? ' is-copied' : ''}`}
      onClick={copy}
      title={label}
      aria-label={label}
    >
      {copied ? <CheckCircle2 size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      <span>{copied ? 'کپی شد' : 'کپی'}</span>
    </button>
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
        toast({ tone: 'info', title: 'سفارش لغو شد', description: 'سفارش از فهرست پرداخت‌های در انتظار خارج شد.' });
        await load();
        return;
      }
      const response = await fetch(`/api/orders/${encodeURIComponent(order.orderNumber)}/cancel`, {
        method: 'POST',
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = body.error ?? 'لغو سفارش انجام نشد. دوباره تلاش کن.';
        setCancelError(message);
        toast({ tone: 'error', title: 'لغو سفارش انجام نشد', description: message });
        return;
      }
      setConfirmingCancel(false);
      toast({ tone: 'success', title: 'سفارش لغو شد', description: 'موجودی کالاها به فروشگاه برگشت.' });
      await load();
    } catch {
      const message = 'ارتباط با سرور برقرار نشد. دوباره تلاش کن.';
      setCancelError(message);
      toast({ tone: 'error', title: 'ارتباط برقرار نشد', description: message });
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
  const statusTone = isPaid ? 'is-success' : isExpired || isFailed ? 'is-error' : 'is-pending';

  if (state === 'loading') {
    return (
      <main id="main" className="vk-pay-page">
        <div className="section-shell">
          <nav className="vk-crumb" aria-label="مسیر صفحه">
            <Link href="/">هاون</Link>
            <span aria-hidden="true">/</span>
            <span>پیگیری پرداخت</span>
          </nav>
          <div className="vk-pay-state-card is-loading" role="status">
            <span className="vk-pay-state-icon" aria-hidden="true">
              <Loader2 size={26} className="vk-spin" />
            </span>
            <p>در حال دریافت وضعیت سفارش…</p>
          </div>
        </div>
        <VibeToaster />
      </main>
    );
  }

  if (state === 'error') {
    return (
      <main id="main" className="vk-pay-page">
        <div className="section-shell">
          <nav className="vk-crumb" aria-label="مسیر صفحه">
            <Link href="/">هاون</Link>
            <span aria-hidden="true">/</span>
            <span>پیگیری پرداخت</span>
          </nav>
          <div className="vk-pay-state-card is-error" role="alert">
            <span className="vk-pay-state-icon" aria-hidden="true">
              <AlertCircle size={30} />
            </span>
            <h1>ارتباط با سرور برقرار نشد</h1>
            <p>وضعیت پرداختت را نتوانستیم بگیریم. دوباره تلاش کن یا چند دقیقه بعد برگرد.</p>
            <button type="button" className="vk-pill vk-pill--solid" onClick={() => void load()}>
              تلاش دوباره
            </button>
          </div>
        </div>
        <VibeToaster />
      </main>
    );
  }

  if (state === 'not-found' || !order) {
    return (
      <main id="main" className="vk-pay-page">
        <div className="section-shell">
          <nav className="vk-crumb" aria-label="مسیر صفحه">
            <Link href="/">هاون</Link>
            <span aria-hidden="true">/</span>
            <span>پیگیری پرداخت</span>
          </nav>
          <div className="vk-pay-state-card is-muted" role="alert">
            <span className="vk-pay-state-icon" aria-hidden="true">
              <AlertCircle size={30} />
            </span>
            <h1>سفارشی پیدا نشد</h1>
            <p>
              شماره سفارش <bdi dir="ltr">{orderNumber}</bdi> در سیستم پیدا نشد. شماره را بررسی کن یا سفارش تازه‌ای ثبت کن.
            </p>
            <Link className="vk-pill vk-pill--solid" href="/products">بازدید از فروشگاه</Link>
          </div>
        </div>
        <VibeToaster />
      </main>
    );
  }

  return (
    <main id="main" className="vk-pay-page">
      <div className="section-shell">
        <nav className="vk-crumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span aria-hidden="true">/</span>
          <span>پیگیری پرداخت</span>
        </nav>

        <header className={`vk-pay-head ${statusTone}`}>
          <span className={`vk-pay-head-icon ${statusTone}`} aria-hidden="true">
            {isPaid ? <CheckCircle2 size={22} /> : isExpired || isFailed ? <AlertCircle size={22} /> : <CreditCard size={22} />}
          </span>
          <div className="vk-pay-head-copy">
            <span className="vk-kicker">وضعیت پرداخت</span>
            <h1>
              پیگیری سفارش <bdi dir="ltr">{order.orderNumber}</bdi>
            </h1>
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
          <span className={`vk-pay-status-pill ${statusTone}`}>{statusText}</span>
        </header>

        <div className="vk-pay-layout">
          <div className="vk-pay-main">
            {!isPaid && (isFailed || needsCardStep) ? (
              <section className="vk-pay-section" aria-labelledby="pay-card-title">
                <div className="vk-pay-section-head">
                  <h2 id="pay-card-title">{isFailed ? 'پرداخت دوباره' : 'شروع پرداخت'}</h2>
                  <p>
                    {isFailed
                      ? 'پرداخت قبلی تأیید نشد. شماره کارت و نام صاحب کارت را دوباره وارد کن تا شماره کارت مقصد و مهلت تازه بگیری.'
                      : 'شماره کارت و نام صاحب کارتت را وارد کن تا شماره کارت مقصد و مهلت پرداخت را بگیری.'}
                  </p>
                </div>
                <CardPaymentSection
                  orderNumber={order.orderNumber}
                  amountToman={order.totalAmount}
                  onStatusChange={handleStatusChange}
                />
              </section>
            ) : null}

            {order.status === 'PENDING_PAYMENT' && order.paymentMethod === 'CARD_TO_CARD' && !order.receiptUrl ? (
              <section className="vk-pay-section" aria-labelledby="card-destination-title">
                <div className="vk-pay-section-head">
                  <h2 id="card-destination-title">واریز به شماره کارت</h2>
                </div>
                <div className="vk-card-destination">
                  <span className="vk-card-bank">{bankName}</span>
                  <div className="vk-card-pan-row">
                    <bdi className="vk-card-pan" dir="ltr">{maskedCard}</bdi>
                    {maskedCard ? <CopyButton text={maskedCard} label="کپی شماره کارت" /> : null}
                  </div>
                  {order.paymentExpiredAt ? (
                    <p className="vk-expiry">
                      <Clock size={13} aria-hidden="true" />
                      مهلت پرداخت تا {formatInstant(order.paymentExpiredAt)}
                    </p>
                  ) : null}
                </div>
              </section>
            ) : null}

            {canUploadReceipt ? (
              <section className="vk-pay-section" aria-label="ثبت فیش پرداخت">
                <ReceiptUpload
                  orderNumber={order.orderNumber}
                  amountToman={order.totalAmount}
                  merchantCardPan={maskedCard ?? undefined}
                  paymentExpiredAt={order.paymentExpiredAt ?? undefined}
                  onUploaded={() => void load()}
                />
              </section>
            ) : null}

            {order.receiptUrl && !isPaid ? (
              <section className="vk-pay-section">
                <div className="vk-status-banner is-wait" role="status">
                  <span className="vk-status-icon" aria-hidden="true">
                    <Upload size={18} />
                  </span>
                  <div>
                    <strong>فیش پرداختت ثبت شد</strong>
                    <p>
                      فیش در انتظار بررسی تیم هاون است.
                      {order.receiptReference ? (
                        <> مرجع بانکی: <bdi dir="ltr">{order.receiptReference}</bdi></>
                      ) : null}
                    </p>
                  </div>
                </div>
              </section>
            ) : null}

            {isPaid ? (
              <section className="vk-pay-section">
                <div className="vk-pay-state-card is-success" role="status">
                  <span className="vk-result-icon" aria-hidden="true">
                    <CheckCircle2 size={34} />
                  </span>
                  <h2>پرداخت تأیید شد</h2>
                  <p>سفارشت پرداخت شد و در حال آماده‌سازی است.</p>
                  {order.paidAt ? <p className="vk-pay-state-meta">زمان تأیید: {formatInstant(order.paidAt)}</p> : null}
                </div>
              </section>
            ) : null}

            {isExpired && !isPaid ? (
              <section className="vk-pay-section">
                <div className="vk-pay-state-card is-error" role="alert">
                  <span className="vk-result-icon" aria-hidden="true">
                    <AlertCircle size={34} />
                  </span>
                  <h2>مهلت پرداخت به پایان رسیده</h2>
                  <p>برای خرید دوباره، سفارش تازه‌ای ثبت کن.</p>
                  <Link className="vk-pill vk-pill--solid" href="/products">ادامه خرید</Link>
                </div>
              </section>
            ) : null}
          </div>

          <aside className="vk-pay-side">
            <section className="vk-summary-card vk-pay-summary" aria-label="خلاصه سفارش">
              <h2>جزئیات پرداخت</h2>
              <div className="vk-pay-track-rows">
                <div className="vk-pay-track-row">
                  <span>وضعیت سفارش</span>
                  <strong className={`vk-pay-track-value ${statusTone}`}>{statusText}</strong>
                </div>
                <div className="vk-pay-track-row">
                  <span>مبلغ قابل پرداخت</span>
                  <strong className="vk-pay-track-value is-amount">{formatToman(order.totalAmount)}</strong>
                </div>
                {order.paymentReference ? (
                  <div className="vk-pay-track-row">
                    <span>شماره مرجع پرداخت</span>
                    <div className="vk-pay-reference-row">
                      <bdi dir="ltr" className="vk-track-mono">{order.paymentReference}</bdi>
                      <CopyButton text={order.paymentReference} label="کپی شماره مرجع" />
                    </div>
                  </div>
                ) : null}
              </div>
            </section>

            {canCancel ? (
              <VibeExpandCard
                id="cancel-step"
                step={<AlertCircle size={15} />}
                title="لغو سفارش"
                summary={confirmingCancel ? 'تأیید لغو سفارش' : 'قبل از تأیید پرداخت می‌توانی لغو کنی'}
                open={confirmingCancel}
                onToggle={() => {
                  if (cancelling) return;
                  setCancelError('');
                  setConfirmingCancel((open) => !open);
                }}
              >
                <p className="vk-step-lead">
                  سفارش لغو شود؟ موجودی به فروشگاه برمی‌گردد و برای خرید باید سفارش تازه ثبت کنی.
                </p>
                {cancelError ? (
                  <div className="vk-alert is-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{cancelError}</span>
                  </div>
                ) : null}
                <div className="vk-cancel-actions">
                  <button
                    type="button"
                    className="vk-primary-action"
                    disabled={cancelling}
                    aria-busy={cancelling}
                    onClick={() => void cancelOrder()}
                  >
                    {cancelling ? (
                      <Loader2 size={16} className="vk-spin" aria-hidden="true" />
                    ) : (
                      <AlertCircle size={15} aria-hidden="true" />
                    )}
                    <span>{cancelling ? 'در حال لغو…' : 'بله، سفارش لغو شود'}</span>
                  </button>
                  <button
                    type="button"
                    className="vk-pill vk-pill--glass"
                    disabled={cancelling}
                    onClick={() => {
                      setConfirmingCancel(false);
                      setCancelError('');
                    }}
                  >
                    بی‌خیال
                  </button>
                </div>
              </VibeExpandCard>
            ) : null}
          </aside>
        </div>

        <p className="vk-pay-foot">
          <Link href="/products">بازدید از فروشگاه</Link>
        </p>
      </div>
      <VibeToaster />
    </main>
  );
}
