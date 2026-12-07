'use client';

import { useState, type CSSProperties, type FormEvent } from 'react';
import { CreditCard, ArrowLeft, Lock } from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { CARD_PAYMENT_METHOD, processCardPayment } from '@/lib/payments/card';
import { formatToman } from '@/lib/iranian/currency';

interface CardPaymentSectionProps {
  orderNumber: string;
  amountToman: number | bigint;
  onSuccess: () => void;
}

export function CardPaymentSection({ orderNumber, amountToman, onSuccess }: CardPaymentSectionProps) {
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bankName, setBankName] = useState<string | null>(null);

  const formatCardNumber = (value: string) =>
    value
      .replace(/\D/g, '')
      .slice(0, 16)
      .replace(/(\d{4})(?=\d)/g, '$1 ');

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
        setError(body.error || 'پرداخت با کارت به کارت ناموفق بود.');
        return;
      }
      setBankName(body.payment?.bankName ?? null);
      onSuccess();
    } catch {
      setError('خطا در ارتباط با سرور.');
    } finally {
      setSubmitting(false);
    }
  };

  const amountLabel = formatToman(amountToman);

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
            {CARD_PAYMENT_METHOD === 'CARD_TO_CARD' ? 'روش پرداخت بانکی شما' : 'پرداخت بانکی'}
          </p>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.9rem 1rem', borderRadius: '10px', background: 'var(--surface-muted, #f7f5f2)', border: '1px solid var(--line, #e5e7eb)' }}>
        <span style={{ fontSize: '12px', color: 'var(--muted, #777b85)' }}>مبلغ قابل پرداخت</span>
        <strong style={{ fontSize: '18px', color: 'var(--ink, #1f2430)' }}>{amountLabel}</strong>
      </div>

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

        {error && <div className="admin-gate-error" style={{ margin: 0 }}>{error}</div>}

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
          پرداخت از طریق شبکه کارت به کارت بانکی (Shetab) انجام می‌شود؛ اطلاعات کارت رمزنگاری و ارسال می‌شود.
        </p>
      </form>

      {bankName && (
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
