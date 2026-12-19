'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, CreditCard, Lock, PackageCheck, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useCart } from '@/components/ui/retail-client';
import { CardPaymentSection } from '@/components/ui/card-payment';
import { LoadingButton } from '@/components/ui/loading-button';
import { FieldError, FormAlert, focusFirstInvalid } from '@/components/ui/form-feedback';
import { addLocalOrder, markLocalOrderPaid } from '@/lib/client/orders';
import { calculateOrderFinancials, formatToman } from '@/lib/iranian/currency';
import { toAsciiDigits } from '@/lib/iranian/national-code';
import { isValidIranianMobile } from '@/lib/iranian/phone-number';
import { orderPayloadSchema } from '@/lib/validation/order';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface CheckoutDraft {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  city: string;
  address: string;
  postalCode: string;
}

/**
 * Persian client-side validation for the delivery form. Runs before the shared
 * order schema so every message is Persian and belongs to a visible field.
 */
function validateCheckout(draft: CheckoutDraft): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = draft.customerName.trim();
  const email = draft.customerEmail.trim();
  const address = draft.address.trim();
  const postalCode = toAsciiDigits(draft.postalCode).replace(/\D/g, '');

  if (!name) errors.customerName = 'نام و نام خانوادگی را وارد کن.';
  else if (name.length < 2) errors.customerName = 'نام باید دست‌کم ۲ حرف باشد.';
  else if (name.length > 120) errors.customerName = 'نام حداکثر ۱۲۰ کاراکتر است؛ کوتاه‌تر بنویس.';

  if (email && !EMAIL_PATTERN.test(email)) {
    errors.customerEmail = 'ایمیل را درست وارد کن؛ مثل sara@example.com.';
  }

  if (!draft.customerPhone.trim()) errors.customerPhone = 'شماره موبایل را وارد کن.';
  else if (!isValidIranianMobile(draft.customerPhone)) {
    errors.customerPhone = 'شماره موبایل معتبر نیست؛ مثل 09121234567.';
  }

  if (draft.city.trim().length < 2) errors.city = 'استان و شهر را وارد کن؛ مثل تهران، تهران.';

  if (!address) errors.address = 'آدرس پستی را وارد کن.';
  else if (address.length < 5) errors.address = 'آدرس را کامل‌تر بنویس؛ خیابان، کوچه و پلاک.';
  else if (address.length > 500) errors.address = 'آدرس حداکثر ۵۰۰ کاراکتر است؛ کوتاه‌تر بنویس.';

  if (!postalCode) errors.postalCode = 'کد پستی را وارد کن.';
  else if (postalCode.length !== 10) errors.postalCode = 'کد پستی باید دقیقاً ۱۰ رقم باشد.';

  return errors;
}

export default function CartView() {
  const { items, setQuantity, removeItem, clearCart } = useCart();
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);
  const [placedTotal, setPlacedTotal] = useState(0);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED' | null>(null);

  const financials = calculateOrderFinancials(
    items.map((item) => ({ unitPriceToman: item.unitPrice, quantity: item.quantity })),
    BigInt(0),
    BigInt(50000)
  );

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const clearFieldError = (field: string) => {
    setSubmitError('');
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSubmitError('');
    setFieldErrors({});

    const draft = { customerName, customerEmail, customerPhone, city, address, postalCode };
    const clientErrors = validateCheckout(draft);
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setSubmitError('برای ثبت سفارش، موارد مشخص‌شده را اصلاح کن.');
      focusFirstInvalid(form);
      return;
    }

    const payload = {
      customerName,
      customerEmail,
      customerPhone,
      address: city.trim() ? `${city.trim()}، ${address.trim()}` : address,
      postalCode,
      items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
    };

    const validation = orderPayloadSchema.safeParse(payload);
    if (!validation.success) {
      const errors: Record<string, string> = {};
      let formError = '';
      for (const issue of validation.error.issues) {
        const field = String(issue.path[0] ?? 'form');
        if (field === 'items') {
          if (!formError) formError = issue.message;
          continue;
        }
        if (!errors[field]) errors[field] = issue.message;
      }
      setFieldErrors(errors);
      setSubmitError(formError || 'چند مورد را درست وارد نکردی؛ فیلدهای مشخص‌شده را ببین.');
      focusFirstInvalid(form);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = body.error || 'نتوانستیم سفارشت را ثبت کنیم. دوباره تلاش کن؛ اگر ادامه پیدا کرد با ما تماس بگیر.';
        if (body.field && body.field !== 'items') {
          setFieldErrors({ [body.field]: message });
          focusFirstInvalid(form);
        } else {
          setSubmitError(message);
        }
        return;
      }
      const order = body.order;
      setPlacedOrder(order?.orderNumber ?? null);
      setPlacedTotal(Number(order?.totalAmount ?? financials.finalPayableToman));
      setPaymentStatus(null);
      if (order?.orderNumber) {
        addLocalOrder({
          orderNumber: order.orderNumber,
          items: (order.items ?? []).map((item: { title: string; quantity: number; unitPrice: number }) => ({
            name: item.title,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          })),
          totalToman: order.totalAmount ?? 0,
          status: 'PENDING_PAYMENT',
          createdAt: order.createdAt ?? new Date().toISOString(),
        });
      }
      clearCart();
    } catch {
      setSubmitError('نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaymentStatusChange = (status: 'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED') => {
    setPaymentStatus(status);
    if (status === 'PAID') {
      markLocalOrderPaid(placedOrder!);
      clearCart();
      setPlacedOrder(null);
    }
  };

  if (placedOrder) {
    return (
      <main id="main" className="section-shell page-shell">
        <div className="order-success">
          <span className="success-icon"><CheckCircle2 size={34} /></span>
          <span className="eyebrow">سفارش ثبت شد</span>
          <h1>ممنون از خریدت!</h1>
          <p>
            سفارش شماره <strong dir="ltr">{placedOrder}</strong> ثبت شد. برای تکمیل خرید، پرداختش کن.
          </p>
          <CardPaymentSection
            orderNumber={placedOrder}
            amountToman={placedTotal}
            onStatusChange={handlePaymentStatusChange}
          />
          {paymentStatus === null && (
            <Link className="ghost-button" href="/products">
              ادامه خرید
              <ArrowLeft size={16} />
            </Link>
          )}
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main id="main" className="section-shell page-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span>/</span>
          <span>سبد خرید</span>
        </nav>
        <div className="empty-state cart-empty">
          <div className="empty-icon"><ShoppingBag size={28} /></div>
          <h1>سبد خریدت خالی است</h1>
          <p>یک قدم تا پیدا کردن لباس دلخواهت فاصله داری. مجموعه هاون را ببین و انتخاب‌هایت را اضافه کن.</p>
          <Link className="primary-button" href="/products">
            دیدن محصولات
            <ArrowLeft size={16} />
          </Link>
          <Link className="text-link" href="/products?saved=1">دیدن علاقه‌مندی‌ها</Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="section-shell page-shell cart-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <span>سبد خرید</span>
      </nav>

      <header className="cart-header">
        <div>
          <span className="eyebrow">سبد خرید تو</span>
          <h1>سبد خرید</h1>
          <p>{totalItems.toLocaleString('fa-IR')} قلم کالا در سبد تو</p>
        </div>
        <Link href="/products" className="text-link">
          ادامه خرید
          <ArrowLeft size={15} />
        </Link>
      </header>

      <div className="cart-layout">
        <div className="cart-main">
          <section className="cart-items" aria-label="اقلام سبد خرید">
            {items.map((item) => (
              <article key={item.variantId} className="cart-item">
                <Link href={`/products/${item.slug}`} className="cart-item-image">
                  <Image src={item.image} alt={item.name} width={100} height={100} />
                </Link>

                <div className="cart-item-info">
                  <Link href={`/products/${item.slug}`} className="cart-item-name">{item.name}</Link>
                  <div className="cart-item-meta">
                    <span><i className="cart-color" style={{ background: item.colorHex }} /> {item.colorName ? `رنگ: ${item.colorName}` : 'رنگ'}</span>
                    <span>سایز {item.size}</span>
                  </div>
                  <button type="button" className="cart-remove" aria-label={`حذف ${item.name} از سبد خرید`} onClick={() => removeItem(item.variantId)}>
                    <Trash2 size={14} />
                    حذف
                  </button>
                </div>

                <div className="cart-item-side">
                  <div className="qty-stepper">
                    <button
                      type="button"
                      aria-label={`کم کردن تعداد ${item.name}`}
                      onClick={() => setQuantity(item.variantId, item.quantity - 1)}
                    >
                      −
                    </button>
                    <span aria-live="polite">{item.quantity.toLocaleString('fa-IR')}</span>
                    <button
                      type="button"
                      aria-label={`افزایش تعداد ${item.name}`}
                      onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>
                  <strong className="cart-line-price">{formatToman(item.unitPrice * item.quantity)}</strong>
                </div>
              </article>
            ))}
          </section>

          <form id="checkout-form" className="checkout-card" onSubmit={handleSubmit} noValidate>
            <div className="checkout-head">
              <h2>اطلاعات تحویل</h2>
              <span><Lock size={14} /> اطلاعات تو محفوظ می‌ماند</span>
            </div>

            <FormAlert>{submitError}</FormAlert>

            <div className="form-grid">
              <label>
                <span>نام و نام خانوادگی</span>
                <input
                  id="checkout-name"
                  value={customerName}
                  onChange={(event) => {
                    setCustomerName(event.target.value);
                    clearFieldError('customerName');
                  }}
                  placeholder="مثل: سارا محمدی"
                  autoComplete="name"
                  aria-invalid={Boolean(fieldErrors.customerName) || undefined}
                  aria-describedby={fieldErrors.customerName ? 'checkout-name-error' : undefined}
                />
                <FieldError id="checkout-name-error">{fieldErrors.customerName}</FieldError>
              </label>
              <label>
                <span>ایمیل (اختیاری، برای دریافت رسید خرید)</span>
                <input
                  id="checkout-email"
                  dir="ltr"
                  value={customerEmail}
                  onChange={(event) => {
                    setCustomerEmail(event.target.value);
                    clearFieldError('customerEmail');
                  }}
                  placeholder="sara@example.com"
                  autoComplete="email"
                  aria-invalid={Boolean(fieldErrors.customerEmail) || undefined}
                  aria-describedby={fieldErrors.customerEmail ? 'checkout-email-error' : undefined}
                />
                <FieldError id="checkout-email-error">{fieldErrors.customerEmail}</FieldError>
              </label>
              <label>
                <span>شماره موبایل</span>
                <input
                  id="checkout-phone"
                  dir="ltr"
                  inputMode="tel"
                  value={customerPhone}
                  onChange={(event) => {
                    setCustomerPhone(event.target.value);
                    clearFieldError('customerPhone');
                  }}
                  placeholder="09121234567"
                  autoComplete="tel"
                  aria-invalid={Boolean(fieldErrors.customerPhone) || undefined}
                  aria-describedby={fieldErrors.customerPhone ? 'checkout-phone-error' : undefined}
                />
                <FieldError id="checkout-phone-error">{fieldErrors.customerPhone}</FieldError>
              </label>
              <label>
                <span>کد پستی</span>
                <input
                  id="checkout-postal"
                  dir="ltr"
                  inputMode="numeric"
                  value={postalCode}
                  onChange={(event) => {
                    setPostalCode(toAsciiDigits(event.target.value).replace(/\D/g, '').slice(0, 10));
                    clearFieldError('postalCode');
                  }}
                  placeholder="1234567890"
                  autoComplete="postal-code"
                  aria-invalid={Boolean(fieldErrors.postalCode) || undefined}
                  aria-describedby={fieldErrors.postalCode ? 'checkout-postal-error' : undefined}
                />
                <FieldError id="checkout-postal-error">{fieldErrors.postalCode}</FieldError>
              </label>
              <label className="full">
                <span>استان و شهر</span>
                <input
                  id="checkout-city"
                  value={city}
                  onChange={(event) => {
                    setCity(event.target.value);
                    clearFieldError('city');
                  }}
                  placeholder="مثل: تهران، تهران"
                  autoComplete="address-level2"
                  aria-invalid={Boolean(fieldErrors.city) || undefined}
                  aria-describedby={fieldErrors.city ? 'checkout-city-error' : undefined}
                />
                <FieldError id="checkout-city-error">{fieldErrors.city}</FieldError>
              </label>
              <label className="full">
                <span>آدرس کامل پستی</span>
                <textarea
                  id="checkout-address"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value);
                    clearFieldError('address');
                  }}
                  placeholder="خیابان، کوچه، پلاک و واحد"
                  autoComplete="street-address"
                  rows={3}
                  aria-invalid={Boolean(fieldErrors.address) || undefined}
                  aria-describedby={fieldErrors.address ? 'checkout-address-error' : undefined}
                />
                <FieldError id="checkout-address-error">{fieldErrors.address}</FieldError>
              </label>
            </div>
          </form>
        </div>

        <aside className="order-summary" aria-label="خلاصه سفارش">
          <h2>خلاصه سفارش</h2>

          <div className="summary-row">
            <span>تعداد اقلام</span>
            <span>{totalItems.toLocaleString('fa-IR')} عدد</span>
          </div>
          <div className="summary-row">
            <span>جمع کالاها</span>
            <span>{formatToman(financials.subtotalToman)}</span>
          </div>
          <div className="summary-row muted">
            <span>مالیات بر ارزش افزوده (۱۰٪)</span>
            <span>{formatToman(financials.vatAmountToman)}</span>
          </div>
          <div className="summary-row muted">
            <span>هزینه ارسال</span>
            <span>{formatToman(financials.shippingFeeToman)}</span>
          </div>

          <div className="summary-total">
            <span>جمع کل قابل پرداخت</span>
            <strong>{formatToman(financials.finalPayableToman)}</strong>
          </div>

          <LoadingButton
            type="submit"
            form="checkout-form"
            className="checkout-submit"
            loading={submitting}
            loadingText="در حال ثبت سفارش..."
            rightIcon={<ArrowLeft size={16} />}
          >
            ثبت سفارش و پرداخت با کارت به کارت
          </LoadingButton>

          <ul className="summary-notes">
            <li><CreditCard size={15} /> پرداخت فقط با کارت به کارت انجام می‌شود</li>
            <li><PackageCheck size={15} /> ارسال در ۲۴ ساعت کاری</li>
            <li><ShieldCheck size={15} /> پرداخت امن و ضمانت اصالت</li>
          </ul>
        </aside>
      </div>
    </main>
  );
}
