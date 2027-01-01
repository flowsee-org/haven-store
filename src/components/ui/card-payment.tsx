'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  Lock,
} from '@/components/ui/hugeicons';
import { focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { toast } from '@/components/vibe/toast';
import { formatToman } from '@/lib/iranian/currency';
import { toAsciiDigits } from '@/lib/iranian/national-code';
import { getShetabBankInfo, isValidShetabCard } from '@/lib/iranian/shetab';
import { ReceiptUpload } from './receipt-upload';
import { BluBankCard } from '@/components/vibe/blubank-card';

type CardField = 'cardNumber' | 'cardHolder';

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
  const { errors, setAll, clearError } = useFieldErrors<CardField>();

  // Payment response fields from the API
  const [paymentReference, setPaymentReference] = useState<string | null>(null);
  const [merchantCardPan, setMerchantCardPan] = useState<string | null>(null);
  const [merchantBankName, setMerchantBankName] = useState<string | null>(null);
  const [paymentExpiredAt, setPaymentExpiredAt] = useState<string | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED' | null>(null);

  const formatCardNumber = (value: string) =>
    toAsciiDigits(value).replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');

  const detectedBank = getShetabBankInfo(cardNumber);

  const handlePay = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const digits = toAsciiDigits(cardNumber).replace(/\D/g, '');
    const holder = cardHolder.trim();

    const next: Partial<Record<CardField, string>> = {};
    if (!digits) next.cardNumber = 'شماره کارت را وارد کن.';
    else if (digits.length !== 16) next.cardNumber = 'شماره کارت باید ۱۶ رقم باشد.';
    else if (!isValidShetabCard(digits)) next.cardNumber = 'شماره کارت معتبر نیست؛ ارقام را دوباره بررسی کن.';

    if (!holder) next.cardHolder = 'نام و نام خانوادگی صاحب کارت را وارد کن.';
    else if (holder.length < 3) next.cardHolder = 'نام صاحب کارت را کامل وارد کن.';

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
      const res = await fetch('/api/payments/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, cardNumber: digits, cardHolder: holder }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = body.error || 'پرداختت تکمیل نشد. شماره کارت را بررسی کن و دوباره تلاش کن.';
        setError(message);
        toast({ tone: 'error', title: 'پرداخت انجام نشد', description: message });
        return;
      }
      setBankName(body.payment?.bankName ?? null);
      setPaymentReference(body.payment?.paymentReference ?? null);
      setMerchantCardPan(body.payment?.merchantCardPan ?? null);
      setMerchantBankName(body.payment?.merchantBankName ?? null);
      setPaymentExpiredAt(body.payment?.paymentExpiredAt ?? null);
      const nextStatus = body.payment?.status === 'PAID' ? 'PAID' : 'PENDING_PAYMENT';
      setPaymentStatus(nextStatus);
      if (nextStatus === 'PAID') {
        toast({ tone: 'success', title: 'پرداخت تأیید شد', description: 'سفارشت پرداخت شد و در حال آماده‌سازی است.' });
      } else {
        toast({
          tone: 'info',
          title: 'اطلاعات پرداخت صادر شد',
          description: body.payment?.merchantCardPan
            ? 'شماره کارت مقصد و مهلت پرداخت آماده است.'
            : 'برای تکمیل خرید، فیش پرداخت را ثبت کن.',
        });
      }
      onStatusChange(nextStatus);
    } catch {
      const message = 'نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.';
      setError(message);
      toast({ tone: 'error', title: 'ارتباط برقرار نشد', description: message });
    } finally {
      setSubmitting(false);
    }
  };

  const amountLabel = formatToman(amount);
  // The receipt photo is needed as soon as the payment is pending, even if the
  // destination card is not configured on this deployment.
  const showReceiptUpload = paymentStatus === 'PENDING_PAYMENT';

  return (
    <div className="vk-payment-card">
      <div className="vk-payment-head">
        <span className="vk-payment-icon" aria-hidden="true">
          <CreditCard size={19} />
        </span>
        <div>
          <h2>پرداخت با کارت به کارت</h2>
          <p>تنها روش پرداخت هاون</p>
        </div>
      </div>

      <div className="vk-payment-amount">
        <span>مبلغ قابل پرداخت</span>
        <strong>{amountLabel}</strong>
      </div>

      {!paymentStatus || paymentStatus === 'PAYMENT_FAILED' ? <BluBankCard /> : null}

      {paymentStatus === 'PAID' ? (
        <div className="vk-status-banner is-success" role="status">
          <span className="vk-status-icon" aria-hidden="true">
            <CheckCircle2 size={18} />
          </span>
          <div>
            <strong>پرداخت تأیید شد</strong>
            <p>سفارشت پرداخت شد و در حال آماده‌سازی است.</p>
          </div>
        </div>
      ) : null}

      {paymentStatus === 'PAYMENT_FAILED' ? (
        <div className="vk-status-banner is-error" role="status">
          <span className="vk-status-icon" aria-hidden="true">
            <AlertCircle size={18} />
          </span>
          <div>
            <strong>پرداخت قبلی تأیید نشد</strong>
            <p>شماره کارتت را دوباره بررسی کن و یک بار دیگر تلاش کن.</p>
          </div>
        </div>
      ) : null}

      {(!paymentStatus || paymentStatus === 'PAYMENT_FAILED') && (
        <form className="vk-payment-form" onSubmit={handlePay} noValidate>
          <div className="vk-field">
            <label htmlFor="card-number">شماره کارت</label>
            <div className="vk-input-wrap">
              <input
                id="card-number"
                className="vk-input is-ltr"
                inputMode="numeric"
                dir="ltr"
                autoComplete="cc-number"
                value={cardNumber}
                onChange={(event) => {
                  setCardNumber(formatCardNumber(event.target.value));
                  clearError('cardNumber');
                }}
                placeholder="1234 5678 9012 3456"
                aria-invalid={Boolean(errors.cardNumber) || undefined}
                aria-describedby={errors.cardNumber ? 'card-number-error' : undefined}
              />
              <Lock size={14} aria-hidden="true" />
            </div>
            {detectedBank && !errors.cardNumber ? (
              <p className="vk-field-hint is-ok">
                <CheckCircle2 size={12} aria-hidden="true" />
                {detectedBank.nameFa}
              </p>
            ) : null}
            {errors.cardNumber ? (
              <p className="vk-field-error" id="card-number-error" role="alert">
                <AlertCircle size={12} aria-hidden="true" />
                {errors.cardNumber}
              </p>
            ) : null}
          </div>

          <div className="vk-field">
            <label htmlFor="card-holder">نام و نام خانوادگی صاحب کارت</label>
            <input
              id="card-holder"
              className="vk-input"
              autoComplete="cc-name"
              value={cardHolder}
              onChange={(event) => {
                setCardHolder(event.target.value);
                clearError('cardHolder');
              }}
              placeholder="نام و نام خانوادگی"
              aria-invalid={Boolean(errors.cardHolder) || undefined}
              aria-describedby={errors.cardHolder ? 'card-holder-error' : undefined}
            />
            {errors.cardHolder ? (
              <p className="vk-field-error" id="card-holder-error" role="alert">
                <AlertCircle size={12} aria-hidden="true" />
                {errors.cardHolder}
              </p>
            ) : null}
          </div>

          {error ? (
            <div className="vk-alert is-error" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <button
            type="submit"
            className="vk-primary-action vk-payment-submit"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? (
              <Loader2 size={17} className="vk-spin" aria-hidden="true" />
            ) : (
              <ArrowLeft size={17} aria-hidden="true" />
            )}
            <span>{submitting ? 'در حال پرداخت…' : `پرداخت ${amountLabel} با کارت به کارت`}</span>
          </button>

          <p className="vk-payment-footnote">
            پرداخت از طریق کارت به کارت انجام می‌شود؛ شماره کارت تو فقط برای شناسایی بانک مبدأ استفاده می‌شود.
          </p>
        </form>
      )}

      {paymentStatus === 'PENDING_PAYMENT' && !merchantCardPan ? (
        <div className="vk-alert is-error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>شماره کارت مقصد تنظیم نشده است؛ واریز نکن. با پشتیبانی هاون تماس بگیر.</span>
        </div>
      ) : null}

      {paymentStatus === 'PENDING_PAYMENT' ? (
        <>
          {merchantCardPan ? (
            <div className="vk-pay-box">
              <h3>
                <CreditCard size={15} aria-hidden="true" /> واریز به کارت {merchantBankName ?? 'بانک تجارت'}
              </h3>
              <div className="vk-pan-row">
                <span className="vk-pan">{merchantCardPan}</span>
                <CopyChip value={merchantCardPan} label="کپی شماره کارت" />
              </div>
              {paymentExpiredAt ? (
                <p className="vk-expiry">
                  <Clock size={13} aria-hidden="true" />
                  مهلت پرداخت تا{' '}
                  {new Date(paymentExpiredAt).toLocaleString('fa-IR', {
                    timeZone: 'Asia/Tehran',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              ) : null}
            </div>
          ) : null}

          {paymentReference ? (
            <div className="vk-pay-box">
              <h3>شماره مرجع پرداخت</h3>
              <div className="vk-pan-row">
                <span className="vk-pan">{paymentReference}</span>
                <CopyChip value={paymentReference} label="کپی شماره مرجع" />
              </div>
            </div>
          ) : null}

          {showReceiptUpload ? (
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
          ) : null}
        </>
      ) : null}

      {bankName && paymentStatus === 'PAID' ? (
        <p className="vk-pay-bank-name">بانک: {bankName}</p>
      ) : null}
    </div>
  );
}

function CopyChip({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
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
