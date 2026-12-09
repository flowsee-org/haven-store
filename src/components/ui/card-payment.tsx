'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import { CreditCard, ArrowLeft, Lock, Upload, Clock } from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { CARD_PAYMENT_METHOD, processCardPayment } from '@/lib/payments/card';
import { formatToman } from '@/lib/iranian/currency';
import { ReceiptUpload } from './receipt-upload';

interface CardPaymentSectionProps {
  orderNumber: string;
  amountToman: number | bigint;
  onStatusChange: (status: 'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED') => void;
}

export function CardPaymentSection({
  orderNumber,
  amountToman,
  onStatusChange,
}: CardPaymentSectionProps) {
  const amount = typeof amountToman === 'bigint' ? Number(amountToman) : amountToman;

  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bankName, setBankName] = useState<string | null>(null);

  // Payment response fields from the API
  const [paymentReference, setPaymentReference] = useState<string | null>(null);
  const [merchantCardPan, setMerchantCardPan] = useState<string | null>(null);
  const [merchantBankName, setMerchantBankName] = useState<string | null>(null);
  const [paymentExpiredAt, setPaymentExpiredAt] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING_PAYMENT' | null>(null);

  const formatCardNumber = (value: string) =>
    value.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');

  const handlePay = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/payments/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, cardNumber, cardHolder }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'پرداختت تکمیل نشد. شماره کارتت رو چک کن و دوباره تلاش کن.');
        return;
      }
      setBankName(body.payment?.bankName ?? null);
      setPaymentReference(body.payment?.paymentReference ?? null);
      setMerchantCardPan(body.payment?.merchantCardPan ?? null);
      setMerchantBankName(body.payment?.merchantBankName ?? null);
      setPaymentExpiredAt(body.payment?.paymentExpiredAt ?? null);
      setPaymentStatus(
        body.payment?.status === 'PAID' ? 'PAID' : 'PENDING_PAYMENT'
      );
      onStatusChange(body.payment?.status === 'PAID' ? 'PAID' : 'PENDING_PAYMENT');
    } catch {
      setError('نتوانستیم به سرور وصل شویم. دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  };

  const amountLabel = formatToman(amount);

  const showReceiptUpload = paymentStatus === 'PENDING_PAYMENT' && !!merchantCardPan;

  return (
    <div
      style={{
        width: '100%',
        maxWidth: '520px',
        borderRadius: '16px',
        border: '1px solid var(--line, #e5e7eb)',
        background: 'linear-gradient(145deg, var(--canvas, #fff), var(--surface-muted, #f7f5f2))',
        padding: '1.5rem',
        display: 'grid',
        gap: '1rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <span
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '12px',
            display: 'grid',
            placeItems: 'center',
            background: 'var(--accent, #bc264b)',
            color: '#fff',
          }}
        >
          <CreditCard size={18} />
        </span>
        <div>
          <h2 style={{ margin: 0, fontSize: '16px' }}>پرداخت اینترنتی · کارت به کارت</h2>
          <p style={{ margin: 0, fontSize: '11px', color: 'var(--muted, #777b85)' }}>
            روش پرداخت بانکی
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
        <span style={{ fontSize: '12px', color: 'var(--muted, #777b85)' }}>مبلغ قابل پرداخت</span>
        <strong style={{ fontSize: '18px', color: 'var(--ink, #1f2430)' }}>{amountLabel}</strong>
      </div>

      {paymentStatus === 'PAID' && (
        <div
          role="status"
          style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}
        >
          <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: '#15803d', fontWeight: 'bold' }}>
            پرداخت تأیید شد
          </p>
          <p style={{ margin: 0, fontSize: '13px', color: '#15803d' }}>
            سفارشت با موفقیت پرداخت شد و در حال پردازشه.
          </p>
        </div>
      )}

      {!paymentStatus && (
        <form onSubmit={handlePay} style={{ display: 'grid', gap: '0.8rem' }}>
          <div>
            <label htmlFor="card-number" style={{ display: 'block', fontSize: '12px', marginBottom: '0.3rem', color: 'var(--ink, #1f2430)' }}>
              شماره کارت
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="card-number"
                inputMode="numeric"
                dir="ltr"
                autoComplete="cc-number"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                placeholder="1234 5678 9012 3456"
                required
                style={inputStyle}
              />
              <Lock size={13} style={{ position: 'absolute', insetInlineEnd: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted, #777b85)' }} />
            </div>
          </div>
          <div>
            <label htmlFor="card-holder" style={{ display: 'block', fontSize: '12px', marginBottom: '0.3rem', color: 'var(--ink, #1f2430)' }}>
              نام گیرنده کارت
            </label>
            <input id="card-holder" autoComplete="cc-name" value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} placeholder="نام خانوادگی و نام کوچک" required style={inputStyle} />
          </div>

          {error && (
            <div className="form-error" role="alert" style={{ margin: 0 }}>
              {error}
            </div>
          )}

          <LoadingButton
            fullWidth
            disabled={submitting}
            loading={submitting}
            loadingText="در حال پرداخت..."
            type="submit"
            rightIcon={<ArrowLeft size={16} />}
          >
            {`پرداخت ${amountLabel} با کارت به کارت`}
          </LoadingButton>
          <p style={{ margin: 0, fontSize: '10px', color: 'var(--muted, #777b85)', textAlign: 'center' }}>
            پرداخت از طریق شبکه کارت به کارت بانکی (شتاب) انجام می‌شود؛ اطلاعات کارت رمزنگاری و ارسال می‌شود.
          </p>
        </form>
      )}

      {paymentStatus === 'PENDING_PAYMENT' && (
        <>
          {merchantCardPan && (
            <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#fef3f4', border: '1px solid #fecaca' }}>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>
                <span aria-hidden="true">💳</span> شماره کارت {merchantBankName ?? 'بانک تجارت'} (مقصد واریز)
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace', fontSize: '15px', color: '#991b1b' }}>
                <span style={{ letterSpacing: '0.05em' }}>{merchantCardPan}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(merchantCardPan.replace(/\D/g, ''))}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                  title="کپی شماره کارت"
                  aria-label="کپی شماره کارت"
                >
                  <CopyIcon size={14} />
                </button>
              </div>
            </div>
          )}

          {paymentReference && (
            <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#fffbeb', border: '1px solid #fcd34d' }}>
              <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: '#a16207', fontWeight: 'bold' }}>
                <span aria-hidden="true">🧾</span> شماره مرجع پرداخت
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontFamily: 'monospace', fontSize: '15px', color: '#a16207' }}>
                <span style={{ letterSpacing: '0.05em' }}>{paymentReference}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(paymentReference)}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
                  title="کپی شماره مرجع"
                  aria-label="کپی شماره مرجع"
                >
                  <CopyIcon size={14} />
                </button>
              </div>
            </div>
          )}

          {paymentExpiredAt && (
            <p style={{ margin: 0, fontSize: '11px', color: '#b91c1c', textAlign: 'center' }}>
              <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              مهلت پرداخت تا{' '}
              <span style={{ fontWeight: 'bold' }}>
                {new Date(paymentExpiredAt).toLocaleString('fa-IR', {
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

          <ReceiptUpload
            orderNumber={orderNumber}
            amountToman={amount}
            merchantCardPan={merchantCardPan ?? undefined}
            paymentExpiredAt={paymentExpiredAt ?? undefined}
            onUploaded={() => {
              setPaymentStatus('PENDING_PAYMENT');
              onStatusChange('PENDING_PAYMENT');
            }}
          />
        </>
      )}

      {bankName && paymentStatus === 'PAID' && (
        <p style={{ margin: 0, fontSize: '11px', textAlign: 'center', color: 'var(--accent, #bc264b)' }}>
          بانک: {bankName}
        </p>
      )}
    </div>
  );
}

const inputStyle: CSSProperties = {
  width: '100%',
  padding: '0.6rem 0.75rem',
  borderRadius: '8px',
  border: '1px solid var(--line, #e5e7eb)',
  fontSize: '13px',
  background: 'var(--canvas, #fff)',
  color: 'var(--text, #4b5160)',
};

function CopyIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M16 4v2a2 2 0 0 1 2 2v4" />
      <path d="M8 20v-2a2 2 0 0 0-2-2H4" />
    </svg>
  );
}
