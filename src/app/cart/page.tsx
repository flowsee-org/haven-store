'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { cartLineLimit, useCart } from '@/components/ui/retail-client';
import { CardPaymentSection } from '@/components/ui/card-payment';
import { AddressPicker, useSavedAddresses } from '@/components/ui/address-book';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';
import { NumberField } from '@/components/ui/number-field';
import { LoadingButton } from '@/components/ui/loading-button';
import { FormAlert } from '@/components/ui/form-feedback';
import { useAuthModal, useSession } from '@/components/ui/auth-modal';
import { addLocalOrder, markLocalOrderPaid } from '@/lib/client/orders';
import { calculateOrderFinancials, formatToman } from '@/lib/iranian/currency';
import { DELIVERY_TIME_SLOTS, orderPayloadSchema } from '@/lib/validation/order';

interface AppliedCoupon {
  code: string;
  percent: number;
  discountAmount: number;
}

export default function CartView() {
  const { items, setQuantity, removeItem, clearCart } = useCart();
  const { addresses: savedAddresses } = useSavedAddresses();
  const { user, loading: sessionLoading } = useSession();
  const { openAuth } = useAuthModal();
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('');
  const [discountCode, setDiscountCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponError, setCouponError] = useState(false);
  const [couponBusy, setCouponBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [placedOrder, setPlacedOrder] = useState<string | null>(null);
  const [placedTotal, setPlacedTotal] = useState(0);
  const [paidOrder, setPaidOrder] = useState<string | null>(null);
  const [pendingCheckout, setPendingCheckout] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED' | null>(null);
  const [shippingConfig, setShippingConfig] = useState({ shippingFeeToman: 50000, freeShippingThresholdToman: 0 });

  const selectedAddress = savedAddresses.find((item) => item.id === selectedAddressId) ?? null;

  useEffect(() => {
    if (savedAddresses.length === 0) {
      setSelectedAddressId('');
      return;
    }
    if (savedAddresses.some((item) => item.id === selectedAddressId)) return;
    const preferred = savedAddresses.find((item) => item.isDefault) ?? savedAddresses[0];
    setSelectedAddressId(preferred.id);
  }, [savedAddresses, selectedAddressId]);

  // A coupon is tied to the exact cart contents; require re-applying after edits.
  useEffect(() => {
    setAppliedCoupon(null);
    setCouponMessage('');
  }, [items]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/storefront/config', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (cancelled || !body) return;
        setShippingConfig({
          shippingFeeToman: Number(body.shippingFeeToman) || 0,
          freeShippingThresholdToman: Number(body.freeShippingThresholdToman) || 0,
        });
      })
      .catch(() => {
        /* keep the defaults; the order endpoint charges the real fee */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const itemsSubtotalToman = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const shippingFeeToman =
    shippingConfig.freeShippingThresholdToman > 0 && itemsSubtotalToman >= shippingConfig.freeShippingThresholdToman
      ? 0
      : shippingConfig.shippingFeeToman;
  const freeShippingRemainingToman =
    shippingConfig.freeShippingThresholdToman > 0
      ? Math.max(0, shippingConfig.freeShippingThresholdToman - itemsSubtotalToman)
      : 0;

  const financials = calculateOrderFinancials(
    items.map((item) => ({ unitPriceToman: item.unitPrice, quantity: item.quantity })),
    BigInt(appliedCoupon?.discountAmount ?? 0),
    BigInt(shippingFeeToman)
  );
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const applyCoupon = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCouponMessage('');
    setCouponError(false);
    const code = discountCode.trim().toUpperCase();
    if (!code) {
      setCouponError(true);
      setCouponMessage('کد تخفیف را وارد کن.');
      return;
    }

    setCouponBusy(true);
    try {
      const response = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setAppliedCoupon(null);
        setCouponError(true);
        setCouponMessage(body.error ?? 'این کد تخفیف قابل استفاده نیست.');
        return;
      }

      setAppliedCoupon({
        code: body.code,
        percent: body.percent,
        discountAmount: body.discountAmount,
      });
      setDiscountCode(body.code);
      setCouponMessage(`کد ${body.code} با ${Number(body.percent).toLocaleString('fa-IR')}٪ تخفیف اعمال شد.`);
    } catch {
      setCouponError(true);
      setCouponMessage('بررسی کد تخفیف انجام نشد. دوباره تلاش کن.');
    } finally {
      setCouponBusy(false);
    }
  };

  const placeOrder = useCallback(async () => {
    setCheckoutError('');
    if (!selectedAddress) {
      setCheckoutError('یک نشانی تحویل انتخاب یا اضافه کن.');
      return;
    }
    if (!deliverySlot) {
      setCheckoutError('زمان پیشنهادی تحویل را انتخاب کن.');
      document.getElementById('delivery-time-options')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const payload = {
      customerName: selectedAddress.recipientName,
      customerEmail: '',
      customerPhone: selectedAddress.recipientPhone,
      address: `${selectedAddress.city}، ${selectedAddress.addressLine}`,
      postalCode: selectedAddress.postalCode,
      deliverySlot,
      discountCode: appliedCoupon?.code ?? '',
      items: items.map((item) => ({ variantId: item.variantId, quantity: item.quantity })),
    };
    const validation = orderPayloadSchema.safeParse(payload);
    if (!validation.success) {
      setCheckoutError(validation.error.issues[0]?.message ?? 'اطلاعات سفارش را بررسی کن.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validation.data),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) {
          setPendingCheckout(true);
          setCheckoutError('برای نهایـی‌کردن سفارش، وارد حساب شو یا ثبت‌نام کن.');
          openAuth('login');
          return;
        }
        setCheckoutError(body.error ?? 'نتوانستیم سفارشت را ثبت کنیم. دوباره تلاش کن.');
        return;
      }

      const order = body.order;
      setPaidOrder(null);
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
      setCheckoutError('نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setSubmitting(false);
    }
  }, [selectedAddress, deliverySlot, appliedCoupon, items, financials.finalPayableToman, openAuth, clearCart]);

  const handleSubmit = () => {
    setCheckoutError('');
    if (sessionLoading) return;
    if (!user) {
      setPendingCheckout(true);
      setCheckoutError('برای نهایـی‌کردن سفارش، وارد حساب شو یا ثبت‌نام کن.');
      openAuth('login');
      return;
    }
    void placeOrder();
  };

  // After the shopper signs in from checkout, finish the order they were placing.
  useEffect(() => {
    if (!user || !pendingCheckout) return;
    setPendingCheckout(false);
    void placeOrder();
  }, [user, pendingCheckout, placeOrder]);

  const handlePaymentStatusChange = (status: 'PAID' | 'PENDING_PAYMENT' | 'PAYMENT_FAILED') => {
    setPaymentStatus(status);
    if (status === 'PAID') {
      markLocalOrderPaid(placedOrder!);
      setPaidOrder(placedOrder);
      clearCart();
      setPlacedOrder(null);
    }
  };

  if (paidOrder) {
    return (
      <main id="main" className="section-shell page-shell cart-page">
        <div className="order-success order-success--paid">
          <span className="success-icon"><CheckCircle2 size={34} /></span>
          <span className="eyebrow">پرداخت تأیید شد</span>
          <h1>خریدت کامل شد</h1>
          <p>
            سفارش شماره <strong dir="ltr">{paidOrder}</strong> پرداخت شد و برای آماده‌سازی به تیم هاون رسید.
          </p>
          <div className="order-success-actions">
            <Link className="primary-button" href={`/payment/${encodeURIComponent(paidOrder)}`}>پیگیری سفارش <ArrowLeft size={16} /></Link>
            <Link className="ghost-button" href="/account">حساب من</Link>
            <Link className="ghost-button" href="/products">ادامه خرید</Link>
          </div>
          <ul className="order-success-steps">
            <li><CheckCircle2 size={16} /> پرداخت کارت‌به‌کارت ثبت شد</li>
            <li><PackageCheck size={16} /> بسته‌بندی و ارسال در ۲۴ ساعت کاری</li>
            <li><ShieldCheck size={16} /> تعویض تا ۷ روز بعد از تحویل</li>
          </ul>
        </div>
      </main>
    );
  }

  if (placedOrder) {
    return (
      <main id="main" className="section-shell page-shell cart-page">
        <div className="order-success">
          <span className="success-icon"><CheckCircle2 size={34} /></span>
          <span className="eyebrow">سفارش ثبت شد</span>
          <h1>ممنون از خریدت!</h1>
          <p>سفارش شماره <strong dir="ltr">{placedOrder}</strong> ثبت شد. برای تکمیل خرید، پرداختش کن.</p>
          <CardPaymentSection orderNumber={placedOrder} amountToman={placedTotal} onStatusChange={handlePaymentStatusChange} />
          {paymentStatus === null && (
            <Link className="ghost-button" href="/products">ادامه خرید <ArrowLeft size={16} /></Link>
          )}
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main id="main" className="section-shell page-shell">
        <nav className="breadcrumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link><span>/</span><span>سبد خرید</span>
        </nav>
        <div className="empty-state cart-empty">
          <div className="empty-icon"><ShoppingBag size={28} /></div>
          <h1>سبد خریدت خالی است</h1>
          <p>مدل دلخواهت را از فروشگاه انتخاب کن و به سبد خرید اضافه کن.</p>
          <Link className="primary-button" href="/products">دیدن محصولات <ArrowLeft size={16} /></Link>
          <Link className="text-link" href="/products?saved=1">دیدن علاقه‌مندی‌ها</Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="section-shell page-shell cart-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link><span>/</span><span>سبد خرید</span>
      </nav>

      <header className="cart-header">
        <div>
          <span className="eyebrow">سبد خرید</span>
          <h1>سبد خرید</h1>
          <p>{totalItems.toLocaleString('fa-IR')} قلم کالا در سبد خرید</p>
        </div>
        <Link href="/products" className="text-link">ادامه خرید <ArrowLeft size={15} /></Link>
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
                    <span><i className="cart-color" style={{ background: item.colorHex }} />{item.colorName ? `رنگ: ${item.colorName}` : 'رنگ'}</span>
                    <span>سایز {item.size}</span>
                  </div>
                  <VibeButton
                    variant="ghost"
                    size="sm"
                    type="button"
                    className="cart-remove h-auto rounded-none px-0 font-normal hover:bg-transparent active:scale-100"
                    aria-label={`حذف ${item.name} از سبد خرید`}
                    onClick={() => removeItem(item.variantId)}
                  >
                    <Trash2 size={14} />حذف
                  </VibeButton>
                </div>
                <div className="cart-item-side">
                  <NumberField
                    value={item.quantity}
                    onChange={(next) => setQuantity(item.variantId, next)}
                    min={1}
                    max={cartLineLimit(item.stock)}
                    aria-label={`تعداد ${item.name}`}
                    className="[&_button]:w-8 [&_input]:w-10"
                  />
                  <strong className="cart-line-price">{formatToman(item.unitPrice * item.quantity)}</strong>
                </div>
              </article>
            ))}
          </section>

          <section className="checkout-card checkout-step-card" aria-labelledby="checkout-address-title">
            <div className="checkout-section-head">
              <span className="checkout-step-number">۱</span>
              <div>
                <h2 id="checkout-address-title">نشانی تحویل</h2>
                <p>یکی از نشانی‌های ذخیره‌شده را برای این سفارش انتخاب کن.</p>
              </div>
            </div>
            <AddressPicker selectedId={selectedAddressId} onSelect={setSelectedAddressId} />
          </section>

          <section className="checkout-card checkout-step-card" aria-labelledby="delivery-time-title">
            <div className="checkout-section-head">
              <span className="checkout-step-number">۲</span>
              <div>
                <h2 id="delivery-time-title">زمان پیشنهادی تحویل</h2>
                <p>بازه‌ای را که برای دریافت سفارش مناسب‌تر است انتخاب کن.</p>
              </div>
            </div>
            <fieldset id="delivery-time-options" className="delivery-slot-group" aria-label="بازه زمانی تحویل">
              {DELIVERY_TIME_SLOTS.map((slot) => (
                <label key={slot.value} className={`delivery-slot-option${deliverySlot === slot.value ? ' is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="delivery-slot"
                    value={slot.value}
                    checked={deliverySlot === slot.value}
                    onChange={() => {
                      setDeliverySlot(slot.value);
                      setCheckoutError('');
                    }}
                  />
                  <Clock3 size={16} aria-hidden="true" />
                  <span><strong>{slot.label}</strong><small>{slot.window}</small></span>
                </label>
              ))}
            </fieldset>
            <p className="delivery-slot-note">این بازه به‌عنوان زمان درخواستی در سفارش ثبت می‌شود.</p>
          </section>

          <section className="checkout-card checkout-step-card" aria-labelledby="coupon-title">
            <div className="checkout-section-head">
              <span className="checkout-step-number">۳</span>
              <div>
                <h2 id="coupon-title">کد تخفیف</h2>
                <p>اگر کد تخفیف داری، اینجا واردش کن.</p>
              </div>
            </div>
            <form className="coupon-form" onSubmit={applyCoupon}>
              <label className="sr-only" htmlFor="checkout-coupon">کد تخفیف</label>
              <Input
                id="checkout-coupon"
                value={discountCode}
                onChange={(event) => {
                  setDiscountCode(event.target.value.toUpperCase());
                  setAppliedCoupon(null);
                  setCouponMessage('');
                }}
                autoComplete="off"
                placeholder="کد تخفیف را وارد کن"
                dir="ltr"
              />
              <LoadingButton type="submit" loading={couponBusy} loadingText="در حال بررسی..." className="coupon-apply">
                اعمال کد
              </LoadingButton>
            </form>
            {couponMessage && (
              <p className={`coupon-feedback${couponError ? ' is-error' : ' is-success'}`} role="status">
                {couponMessage}
              </p>
            )}
          </section>

          {checkoutError && <FormAlert>{checkoutError}</FormAlert>}
        </div>

        <aside className="order-summary" aria-label="خلاصه سفارش">
          <h2>خلاصه سفارش</h2>
          <div className="summary-row"><span>تعداد اقلام</span><span>{totalItems.toLocaleString('fa-IR')} عدد</span></div>
          <div className="summary-row"><span>جمع کالاها</span><span>{formatToman(financials.subtotalToman)}</span></div>
          <div className="summary-row muted"><span>مالیات بر ارزش افزوده (۱۰٪)</span><span>{formatToman(financials.vatAmountToman)}</span></div>
          <div className="summary-row muted"><span>هزینه ارسال</span><span>{shippingFeeToman === 0 ? 'رایگان' : formatToman(financials.shippingFeeToman)}</span></div>
          {freeShippingRemainingToman > 0 && (
            <p className="summary-ship-note">
              با {formatToman(freeShippingRemainingToman)} خرید بیشتر، ارسال رایگان می‌شود.
            </p>
          )}
          {appliedCoupon && (
            <div className="summary-row summary-discount">
              <span><Tag size={14} /> تخفیف {appliedCoupon.code}</span>
              <strong>− {formatToman(financials.couponDiscountToman)}</strong>
            </div>
          )}
          <div className="summary-total"><span>مبلغ قابل پرداخت</span><strong>{formatToman(financials.finalPayableToman)}</strong></div>

          {!user && !sessionLoading && (
            <div className="checkout-login-note">
              <strong>برای ثبت سفارش وارد حساب شو</strong>
              <span>ورود یا ثبت‌نام چند لحظه بیشتر طول نمی‌کشد.</span>
            </div>
          )}

          <LoadingButton
            type="button"
            className="checkout-submit checkout-submit--desktop"
            loading={submitting}
            disabled={sessionLoading}
            loadingText="در حال ثبت سفارش..."
            rightIcon={<ArrowLeft size={16} />}
            onClick={() => void handleSubmit()}
          >
            {user ? 'ثبت سفارش با کارت‌به‌کارت' : 'ورود یا ثبت‌نام و ادامه'}
          </LoadingButton>

          <ul className="summary-notes">
            <li><CreditCard size={15} /> پرداخت فقط با کارت‌به‌کارت انجام می‌شود</li>
            <li><MapPin size={15} /> {selectedAddress ? `تحویل به ${selectedAddress.title}` : 'نشانی تحویل را انتخاب کن'}</li>
            <li><PackageCheck size={15} /> زمان درخواستی تحویل در سفارش ثبت می‌شود</li>
            <li><ShieldCheck size={15} /> پرداخت پس از ثبت سفارش انجام می‌شود</li>
          </ul>
        </aside>
      </div>

      <div className="cart-sticky-checkout" aria-label="ادامه ثبت سفارش">
        <div><span>مبلغ قابل پرداخت</span><strong>{formatToman(financials.finalPayableToman)}</strong></div>
        <LoadingButton
          type="button"
          className="checkout-submit"
          loading={submitting}
          disabled={sessionLoading}
          loadingText="در حال ثبت..."
          onClick={() => void handleSubmit()}
        >
          {user ? 'ثبت سفارش' : 'ورود یا ثبت‌نام'}
          <ArrowLeft size={16} />
        </LoadingButton>
      </div>
    </main>
  );
}
