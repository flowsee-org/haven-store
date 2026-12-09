import { notFound } from 'next/navigation';
import { Clock, CreditCard, CheckCircle2, AlertCircle, Upload, Copy } from 'lucide-react';
import Link from 'next/link';
import { formatToman } from '@/lib/iranian/currency';
import { ReceiptUpload } from '@/components/ui/receipt-upload';

interface TrackingPageProps {
  params: Promise<{ orderNumber: string }>;
}

export default async function PaymentTrackingPage({
  params,
}: TrackingPageProps) {
  const { orderNumber } = await params;

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000'}/api/payment/track/${encodeURIComponent(orderNumber)}`,
    { cache: 'no-store' }
  );

  if (!res.ok) {
    notFound();
  }

  const body = await res.json();
  const order = body.order;

  if (!order) {
    notFound();
  }

  const isPaid = order.status === 'PAID';
  const isExpired = order.isExpired;
  const canUploadReceipt = !isPaid && !isExpired && order.paymentMethod === 'CARD_TO_CARD';

  const maskedCard = order.merchantCardPan;
  const bankName = order.merchantBankName || 'بانک تجارت';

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
              {isPaid ? 'پرداخت تایید شد' : isExpired ? 'مهلت پرداخت به پایان رسیده' : 'در انتظار تایید'}
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <div style={{ padding: '1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
            <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: 'var(--muted, #777b85)' }}>وضعیت سفارش</p>
            <span style={{ fontWeight: 600, fontSize: '15px', color: isPaid ? '#15803d' : isExpired ? '#b91c1c' : '#a16207' }}>
              {isPaid ? (
                <>
                  <span aria-hidden="true">✅</span> پرداخت‌شده و در حال آماده‌سازی
                </>
              ) : isExpired ? (
                <>
                  <span aria-hidden="true">⏳</span> مهلت پرداخت به پایان رسیده
                </>
              ) : (
                <>
                  <span aria-hidden="true">⏳</span> در انتظار تایید پرداخت
                </>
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
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(order.paymentReference)}
                  style={{ background: 'none', border: '1px solid var(--line, #e5e7eb)', borderRadius: '6px', padding: '0.4rem', cursor: 'pointer', color: 'var(--muted, #777b85)' }}
                  title="کپی شماره مرجع"
                  aria-label="کپی شماره مرجع"
                >
                  <Copy size={14} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Merchant card details for payment */}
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
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(maskedCard.replace(/\D/g, ''))}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#991b1b' }}
                  title="کپی شماره کارت"
                  aria-label="کپی شماره کارت"
                >
                  <Copy size={14} />
                </button>
              </div>
              {order.paymentExpiredAt && (
                <p style={{ margin: '0.75rem 0 0 0', fontSize: '12px', color: '#b91c1c' }}>
                  <Clock size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                  مهلت پرداخت تا{' '}
                  <span style={{ fontWeight: 600 }}>
                    {new Date(order.paymentExpiredAt).toLocaleString('fa-IR', {
                      timeZone: 'Asia/Tehran',
                      year: 'numeric',
                      month: '2-digit',
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </p>
              )}
            </div>
          </section>
        )}

        {/* Receipt upload section */}
        {canUploadReceipt && (
          <section style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '16px', margin: '0 0 0.75rem 0', color: 'var(--ink, #1f2430)' }}>
              آپلود فیش پرداخت
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--muted, #777b85)', marginBottom: '0.75rem' }}>
              بعد از واریز مبلغ، لینک فیش و شماره پیگیری بانکی رو آپلود کن تا سفارشت تایید بشه.
            </p>
            <ReceiptUpload
              orderNumber={order.orderNumber}
              amountToman={order.totalAmount}
              merchantCardPan={maskedCard ?? undefined}
              paymentExpiredAt={order.paymentExpiredAt ?? undefined}
              onUploaded={() => {
                window.location.reload();
              }}
            />
          </section>
        )}

        {/* Receipt already uploaded */}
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

        {/* Paid confirmation */}
        {isPaid && (
          <section style={{ padding: '1.5rem', borderRadius: '16px', background: '#f0fdf4', border: '1px solid #bbf7d0', textAlign: 'center' }}>
            <CheckCircle2 size={40} style={{ color: '#16a34a', marginBottom: '1rem' }} />
            <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '20px', color: '#15803d' }}>پرداخت تایید شد</h2>
            <p style={{ margin: '0 0 1rem 0', color: '#15803d', fontSize: '14px' }}>
              سفارشت با موفقیت پرداخت شد و در حال پردازشه.
            </p>
            {order.paidAt && (
              <p style={{ margin: 0, fontSize: '12px', color: '#15803d' }}>
                زمان تایید:{' '}
                {new Date(order.paidAt).toLocaleString('fa-IR', {
                  timeZone: 'Asia/Tehran',
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </section>
        )}

        {/* Expired notice */}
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
          <Link
            href="/products"
            style={{ color: 'var(--accent, #bc264b)', textDecoration: 'none', fontSize: '14px' }}
          >
            بازدید از فروشگاه →
          </Link>
        </div>
      </div>
    </main>
  );
}
