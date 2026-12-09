'use client';

import { useState, type FormEvent } from 'react';
import { Upload, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { formatToman } from '@/lib/iranian/currency';

interface ReceiptUploadProps {
  orderNumber: string;
  amountToman: number;
  merchantCardPan?: string;
  paymentExpiredAt?: string;
  onUploaded?: () => void;
}

export function ReceiptUpload({
  orderNumber,
  amountToman,
  merchantCardPan,
  paymentExpiredAt,
  onUploaded,
}: ReceiptUploadProps) {
  const [receiptUrl, setReceiptUrl] = useState('');
  const [receiptReference, setReceiptReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [uploaded, setUploaded] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');

    if (!receiptUrl || !receiptReference) {
      setError('لینک فیش و شماره پیگیری رو وارد کن.');
      setSubmitting(false);
      return;
    }

    try {
      const res = await fetch('/api/payments/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, receiptUrl, receiptReference }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'فیش پرداختت آپلود نشد. دوباره تلاش کن.');
        setSubmitting(false);
        return;
      }
      setUploaded(true);
      onUploaded?.();
    } catch {
      setError('نتوانستیم به سرور وصل شویم. دوباره تلاش کن.');
      setSubmitting(false);
    } finally {
      if (!uploaded) setSubmitting(false);
    }
  };

  const expiryLabel = paymentExpiredAt
    ? `مهلت پرداخت تا ${new Date(paymentExpiredAt).toLocaleString('fa-IR', {
        timeZone: 'Asia/Tehran',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : '';

  if (uploaded) {
    return (
      <div role="status" style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--ink, #1f2430)' }}>
        <CheckCircle2 size={32} aria-hidden="true" style={{ color: '#16a34a', marginBottom: '0.5rem' }} />
        <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '18px' }}>فیش پرداخت آپلود شد</h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--muted, #777b85)' }}>
          فیشت دریافت شد و بعد از بررسی تیم هاون، سفارشت تأیید می‌شه.
        </p>
      </div>
    );
  }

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
          <Upload size={18} />
        </span>
        <div>
          <h2 style={{ margin: 0, fontSize: '16px' }}>آپلود فیش پرداخت</h2>
          <p style={{ margin: 0, fontSize: '11px', color: 'var(--muted, #777b85)' }}>
            بعد از واریز، لینک فیش و شماره پیگیری بانکی رو اینجا آپلود کن.
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
        <span style={{ fontSize: '12px', color: 'var(--muted, #777b85)' }}>مبلغ قابل پرداخت</span>
        <strong style={{ fontSize: '18px', color: 'var(--ink, #1f2430)' }}>
          {formatToman(amountToman)}
        </strong>
      </div>

      {merchantCardPan && (
        <div style={{ padding: '0.9rem 1rem', borderRadius: '10px', background: '#fef3f4', border: '1px solid #fecaca' }}>
          <p style={{ margin: '0 0 0.5rem 0', fontSize: '12px', color: '#991b1b', fontWeight: 'bold' }}>
            شماره کارت مقصد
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

      {expiryLabel && (
        <p style={{ margin: 0, fontSize: '11px', color: '#b91c1c', textAlign: 'center' }}>
          <Clock size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
          {expiryLabel}
        </p>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.8rem' }}>
        <div>
          <label
            htmlFor="receipt-url"
            style={{ display: 'block', fontSize: '12px', marginBottom: '0.3rem', color: 'var(--ink, #1f2430)' }}
          >
            لینک فیش پرداخت
          </label>
          <input
            id="receipt-url"
            value={receiptUrl}
            onChange={(e) => setReceiptUrl(e.target.value)}
            placeholder="لینک آپلود شده فیش (مثلاً گوگل درایو، عکسابر و ...) "
            required
            style={{
              width: '100%',
              padding: '0.6rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid var(--line, #e5e7eb)',
              fontSize: '13px',
              background: 'var(--canvas, #fff)',
              color: 'var(--text, #4b5160)',
            }}
          />
        </div>
        <div>
          <label
            htmlFor="receipt-reference"
            style={{ display: 'block', fontSize: '12px', marginBottom: '0.3rem', color: 'var(--ink, #1f2430)' }}
          >
            شماره پیگیری مرجع از بانک
          </label>
          <input
            id="receipt-reference"
            inputMode="numeric"
            dir="ltr"
            value={receiptReference}
            onChange={(e) => setReceiptReference(e.target.value)}
            placeholder="شماره پیگیری ۱۶ رقمی از فیش"
            required
            style={{
              width: '100%',
              padding: '0.6rem 0.75rem',
              borderRadius: '8px',
              border: '1px solid var(--line, #e5e7eb)',
              fontSize: '13px',
              background: 'var(--canvas, #fff)',
              color: 'var(--text, #4b5160)',
            }}
          />
        </div>

        {error && (
          <div role="alert" style={{ margin: 0, fontSize: '12px', color: '#b91c1c', background: '#fef2f2', padding: '0.6rem', borderRadius: '6px' }}>
            <AlertCircle size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '6px' }} />
            {error}
          </div>
        )}

        <LoadingButton
          fullWidth
          disabled={submitting || !receiptUrl || !receiptReference}
          loading={submitting}
          loadingText="در حال آپلود..."
          type="submit"
          rightIcon={<Upload size={16} />}
        >
          آپلود فیش و تأیید درخواست پرداخت
        </LoadingButton>
      </form>
    </div>
  );
}

function CopyIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M16 4v2a2 2 0 0 1 2 2v4" />
      <path d="M8 20v-2a2 2 0 0 0-2-2H4" />
    </svg>
  );
}
