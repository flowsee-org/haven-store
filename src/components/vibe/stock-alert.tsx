'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Bell, CheckCircle2, X } from '@/components/ui/hugeicons';
import { StatusSpinner } from '@/components/ui/status-spinner';
import { useSession } from '@/components/ui/auth-modal';
import { addLocalStockAlert } from '@/lib/client/stock-alerts';
import { normalizeIranianMobile } from '@/lib/iranian/phone-number';
import type { HavenProduct } from '@/lib/mock-products';

type ProductVariant = NonNullable<HavenProduct['variants']>[number];

/**
 * "Notify me" button shown when the selected size is sold out. Opens a VibeKit
 * dialog where guests enter a phone number and signed-in customers can submit
 * with their account number. Requests go to the API (database) or, in preview
 * mode, to localStorage so the admin panel can still manage them.
 */
export function VibeStockNotify({
  product,
  variant,
  className = '',
}: {
  product: HavenProduct;
  variant: ProductVariant;
  className?: string;
}) {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [donePhone, setDonePhone] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (user?.phone) {
      setPhone((current) => current || user.phone);
    }
  }, [user?.phone]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 80);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  const openModal = () => {
    setDonePhone('');
    setError('');
    setFieldError('');
    if (!phone && user?.phone) setPhone(user.phone);
    setOpen(true);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setFieldError('');

    const mobile = normalizeIranianMobile(phone);
    if (!mobile) {
      setFieldError('شماره موبایل معتبر نیست؛ مثل 09121234567.');
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/stock-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productSlug: product.slug,
          size: variant.size,
          colorName: variant.colorName || null,
          phone: mobile.national,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error ?? 'ثبت درخواست انجام نشد. دوباره تلاش کن.');
      }

      if (body.preview) {
        addLocalStockAlert({
          productId: product.slug,
          productSlug: product.slug,
          productTitle: product.name,
          size: variant.size,
          colorName: variant.colorName || null,
          phone: mobile.national,
          accountPhone: user?.phone ?? null,
        });
      }

      setPhone(mobile.national);
      setDonePhone(mobile.national);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ثبت درخواست انجام نشد. دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={`vk-notify-btn${className ? ` ${className}` : ''}`}
        onClick={openModal}
        aria-haspopup="dialog"
      >
        <Bell size={18} aria-hidden="true" />
        <span>خبرم کن</span>
      </button>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="vk-notify-backdrop"
              role="presentation"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setOpen(false);
              }}
            >
              <div
                className="vk-notify-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="vk-notify-title"
              >
                <header className="vk-notify-head">
                  <div className="vk-notify-head-copy">
                    <span className="vk-notify-icon" aria-hidden="true">
                      <Bell size={19} />
                    </span>
                    <div>
                      <h2 id="vk-notify-title">خبرم کن</h2>
                      <p>وقتی این سایز دوباره موجود شد، بهت خبر می‌دهیم.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="vk-notify-close"
                    aria-label="بستن"
                    onClick={() => setOpen(false)}
                  >
                    <X size={17} aria-hidden="true" />
                  </button>
                </header>

                <div className="vk-notify-product">
                  <strong>{product.name}</strong>
                  <div className="vk-notify-chips">
                    {variant.colorName ? (
                      <span>
                        <i style={{ background: variant.colorHex }} aria-hidden="true" />
                        {variant.colorName}
                      </span>
                    ) : null}
                    <span>سایز {variant.size}</span>
                  </div>
                </div>

                {donePhone ? (
                  <div className="vk-notify-done" role="status">
                    <span className="vk-notify-done-icon" aria-hidden="true">
                      <CheckCircle2 size={28} />
                    </span>
                    <h3>درخواستت ثبت شد</h3>
                    <p>
                      به‌محض موجود شدن سایز {variant.size}، به شماره{' '}
                      <bdi dir="ltr">{donePhone}</bdi> خبرت می‌دهیم.
                    </p>
                    <button
                      type="button"
                      className="vk-pill vk-pill--solid vk-notify-submit"
                      onClick={() => setOpen(false)}
                    >
                      باشه
                    </button>
                  </div>
                ) : (
                  <form className="vk-notify-form" onSubmit={submit} noValidate>
                    <label htmlFor="vk-notify-phone">شماره تماس</label>
                    <input
                      ref={inputRef}
                      id="vk-notify-phone"
                      className="vk-notify-input"
                      dir="ltr"
                      inputMode="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(event) => {
                        setPhone(event.target.value);
                        setFieldError('');
                      }}
                      placeholder="09121234567"
                      aria-invalid={Boolean(fieldError) || undefined}
                      aria-describedby={fieldError ? 'vk-notify-phone-error' : undefined}
                    />
                    {fieldError ? (
                      <span id="vk-notify-phone-error" className="vk-notify-error" role="alert">
                        <AlertCircle size={13} aria-hidden="true" /> {fieldError}
                      </span>
                    ) : null}
                    <small className="vk-notify-hint">
                      {user
                        ? 'این شماره از حساب کاربری‌ات آمده؛ اگر شمارهٔ تماس دیگری داری، همین‌جا بنویس.'
                        : 'فقط برای اعلام موجودی همین سایز استفاده می‌شود.'}
                    </small>

                    {error ? (
                      <div className="vk-notify-alert" role="alert">
                        <AlertCircle size={15} aria-hidden="true" />
                        <span>{error}</span>
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      className="vk-pill vk-pill--solid vk-notify-submit"
                      disabled={submitting}
                      aria-busy={submitting}
                    >
                      {submitting ? (
                        <StatusSpinner size={16} state="loading" />
                      ) : (
                        <Bell size={15} aria-hidden="true" />
                      )}
                      {submitting ? 'در حال ثبت…' : 'ثبت درخواست'}
                    </button>
                  </form>
                )}
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
