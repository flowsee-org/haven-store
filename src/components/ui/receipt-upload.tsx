'use client';

import { useState, type FormEvent } from 'react';
import { Upload, CheckCircle2, Clock, Receipt } from 'lucide-react';
import { LoadingButton } from '@/components/ui/loading-button';
import { FieldError, FormAlert, focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { formatToman } from '@/lib/iranian/currency';
import { toAsciiDigits } from '@/lib/iranian/national-code';

interface ReceiptUploadProps {
  orderNumber: string;
  amountToman: number;
  merchantCardPan?: string;
  paymentExpiredAt?: string;
  onUploaded?: () => void;
}

type ReceiptField = 'receiptUrl' | 'receiptReference';

const RECEIPT_URL_PATTERN = /^https?:\/\/[^\s.]+\.[^\s]{2,}$/i;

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
  const { errors, setAll, clearError } = useFieldErrors<ReceiptField>();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;

    const next: Partial<Record<ReceiptField, string>> = {};
    const url = receiptUrl.trim();
    const reference = toAsciiDigits(receiptReference).replace(/\D/g, '');

    if (!url) next.receiptUrl = 'لینک فیش را وارد کن.';
    else if (!RECEIPT_URL_PATTERN.test(url)) {
      next.receiptUrl = 'لینک فیش باید کامل باشد و با https:// شروع شود.';
    }

    if (!reference) next.receiptReference = 'شماره پیگیری بانکی را وارد کن.';
    else if (reference.length < 6) next.receiptReference = 'شماره پیگیری باید دست‌کم ۶ رقم باشد.';
    else if (reference.length > 24) next.receiptReference = 'شماره پیگیری حداکثر ۲۴ رقم است.';

    if (Object.keys(next).length > 0) {
      setAll(next);
      setError('');
      focusFirstInvalid(form);
      return;
    }

    setAll({});
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/payments/receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, receiptUrl: url, receiptReference: reference }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(body.error || 'فیش پرداختت ثبت نشد. دوباره تلاش کن.');
        return;
      }
      setUploaded(true);
      onUploaded?.();
    } catch {
      setError('نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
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
      <div className="receipt-done" role="status">
        <CheckCircle2 size={30} aria-hidden="true" />
        <h3>فیش پرداخت ثبت شد</h3>
        <p>فیشت دریافت شد؛ بعد از بررسی تیم هاون، سفارشت تأیید می‌شود.</p>
      </div>
    );
  }

  return (
    <div className="receipt-card">
      <div className="pay-card-head">
        <span className="pay-card-icon"><Upload size={18} aria-hidden="true" /></span>
        <div>
          <h2>ثبت فیش پرداخت</h2>
          <p>بعد از واریز، لینک فیش و شماره پیگیری را اینجا ثبت کن.</p>
        </div>
      </div>

      <div className="pay-amount">
        <span>مبلغ قابل پرداخت</span>
        <strong>{formatToman(amountToman)}</strong>
      </div>

      {merchantCardPan && (
        <div className="pay-destination">
          <h3><Receipt size={14} aria-hidden="true" /> شماره کارت مقصد</h3>
          <p className="pay-pan">{merchantCardPan}</p>
        </div>
      )}

      {expiryLabel && (
        <p className="pay-expiry">
          <Clock size={12} aria-hidden="true" />
          {expiryLabel}
        </p>
      )}

      <form className="pay-form" onSubmit={handleSubmit} noValidate>
        <div className="pay-field">
          <label htmlFor="receipt-url">لینک فیش پرداخت</label>
          <input
            id="receipt-url"
            dir="ltr"
            inputMode="url"
            value={receiptUrl}
            onChange={(event) => {
              setReceiptUrl(event.target.value);
              clearError('receiptUrl');
            }}
            placeholder="https://example.com/receipt.jpg"
            aria-invalid={Boolean(errors.receiptUrl) || undefined}
            aria-describedby={errors.receiptUrl ? 'receipt-url-error' : undefined}
          />
          <FieldError id="receipt-url-error">{errors.receiptUrl}</FieldError>
        </div>

        <div className="pay-field">
          <label htmlFor="receipt-reference">شماره پیگیری بانکی</label>
          <input
            id="receipt-reference"
            inputMode="numeric"
            dir="ltr"
            value={receiptReference}
            onChange={(event) => {
              setReceiptReference(event.target.value);
              clearError('receiptReference');
            }}
            placeholder="شماره پیگیری روی فیش"
            aria-invalid={Boolean(errors.receiptReference) || undefined}
            aria-describedby={errors.receiptReference ? 'receipt-reference-error' : undefined}
          />
          <FieldError id="receipt-reference-error">{errors.receiptReference}</FieldError>
        </div>

        <FormAlert>{error}</FormAlert>

        <LoadingButton
          fullWidth
          disabled={submitting}
          loading={submitting}
          loadingText="در حال ثبت فیش..."
          type="submit"
          rightIcon={<Upload size={16} />}
        >
          ثبت فیش و تأیید درخواست پرداخت
        </LoadingButton>
      </form>
    </div>
  );
}
