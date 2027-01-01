'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock3,
  CreditCard,
  Loader2,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
} from '@/components/ui/hugeicons';
import Link from 'next/link';
import Image from 'next/image';
import { cartLineLimit, useCart } from '@/components/ui/retail-client';
import { CardPaymentSection } from '@/components/ui/card-payment';
import { AddressPicker, useSavedAddresses } from '@/components/ui/address-book';
import { NumberField } from '@/components/ui/number-field';
import { useAuthModal, useSession } from '@/components/ui/auth-modal';
import { VibeExpandCard } from '@/components/vibe/expandable';
import { VibeToaster, toast } from '@/components/vibe/toast';
import { addLocalOrder, markLocalOrderPaid } from '@/lib/client/orders';
import { calculateOrderFinancials, formatToman } from '@/lib/iranian/currency';
import { DELIVERY_TIME_SLOTS, orderPayloadSchema } from '@/lib/validation/order';

interface AppliedCoupon {
  code: string;
  percent: number;
  discountAmount: number;
}

type StepKey = 'address' | 'delivery' | 'coupon';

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
  const [openCards, setOpenCards] = useState<Record<StepKey, boolean>>({
    address: true,
    delivery: true,
    coupon: false,
  });

  const selectedAddress = savedAddresses.find((item) => item.id === selectedAddressId) ?? null;
  const selectedSlot = DELIVERY_TIME_SLOTS.find((slot) => slot.value === deliverySlot) ?? null;

  const toggleCard = (key: StepKey) => {
    setOpenCards((current) => ({ ...current, [key]: !current[key] }));
  };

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

  /** Delivery details a shopper must pick before the order can be placed. */
  const missingSteps: string[] = [
    ...(selectedAddress ? [] : ['نشانی تحویل']),
    ...(deliverySlot ? [] : ['زمان تحویل']),
  ];

  const financials = calculateOrderFinancials(
    items.map((item) => ({ unitPriceToman: item.unitPrice, quantity: item.quantity })),
    BigInt(appliedCoupon?.discountAmount ?? 0),
    BigInt(shippingFeeToman)
  );
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleRemoveItem = (variantId: string, name: string) => {
    removeItem(variantId);
    toast({ tone: 'info', title: 'از سبد خرید حذف شد', description: name });
  };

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
        const message = body.error ?? 'این کد تخفیف قابل استفاده نیست.';
        setCouponMessage(message);
        toast({ tone: 'error', title: 'کد تخفیف اعمال نشد', description: message });
        return;
      }

      setAppliedCoupon({
        code: body.code,
        percent: body.percent,
        discountAmount: body.discountAmount,
      });
      setDiscountCode(body.code);
      const message = `کد ${body.code} با ${Number(body.percent).toLocaleString('fa-IR')}٪ تخفیف اعمال شد.`;
      setCouponMessage(message);
      toast({ tone: 'success', title: 'کد تخفیف اعمال شد', description: message });
    } catch {
      const message = 'بررسی کد تخفیف انجام نشد. دوباره تلاش کن.';
      setCouponError(true);
      setCouponMessage(message);
      toast({ tone: 'error', title: 'بررسی کد تخفیف انجام نشد', description: message });
    } finally {
      setCouponBusy(false);
    }
  };

  const placeOrder = useCallback(async () => {
    setCheckoutError('');
    if (!selectedAddress) {
      const message = 'یک نشانی تحویل انتخاب یا اضافه کن.';
      setCheckoutError(message);
      setOpenCards((current) => ({ ...current, address: true }));
      toast({ tone: 'info', title: 'نشانی تحویل لازم است', description: message });
      return;
    }
    if (!deliverySlot) {
      const message = 'زمان پیشنهادی تحویل را انتخاب کن.';
      setCheckoutError(message);
      setOpenCards((current) => ({ ...current, delivery: true }));
      window.setTimeout(() => {
        document.getElementById('delivery-step')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 70);
      toast({ tone: 'info', title: 'زمان تحویل لازم است', description: message });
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
      const message = validation.error.issues[0]?.message ?? 'اطلاعات سفارش را بررسی کن.';
      setCheckoutError(message);
      toast({ tone: 'error', title: 'اطلاعات سفارش کامل نیست', description: message });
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
          setCheckoutError('برای نهایی‌کردن سفارش، وارد حساب شو یا ثبت‌نام کن.');
          openAuth('login');
          return;
        }
        const message = body.error ?? (
          response.status === 503
            ? 'ثبت سفارش فعلاً در دسترس نیست. کمی بعد دوباره تلاش کن یا با پشتیبانی تماس بگیر.'
            : 'نتوانستیم سفارشت را ثبت کنیم. دوباره تلاش کن.'
        );
        setCheckoutError(message);
        toast({ tone: 'error', title: 'ثبت سفارش انجام نشد', description: message });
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
        toast({
          tone: 'success',
          title: 'سفارش ثبت شد',
          description: `شماره سفارش ${order.orderNumber}`,
        });
      }
      clearCart();
    } catch {
      const message = 'نتوانستیم به سرور وصل شویم. اتصالت را بررسی کن و دوباره تلاش کن.';
      setCheckoutError(message);
      toast({ tone: 'error', title: 'ارتباط برقرار نشد', description: message });
    } finally {
      setSubmitting(false);
    }
  }, [selectedAddress, deliverySlot, appliedCoupon, items, financials.finalPayableToman, openAuth, clearCart]);

  const handleSubmit = () => {
    setCheckoutError('');
    if (submitting) return;
    // Ask for the delivery details before the account gate: a guest who signs in
    // first would otherwise come back to a failed order with an empty address.
    if (!selectedAddress) {
      const message = 'برای ادامه، یک نشانی تحویل انتخاب یا اضافه کن.';
      setCheckoutError(message);
      setOpenCards((current) => ({ ...current, address: true }));
      window.setTimeout(() => {
        document.getElementById('address-step')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 70);
      toast({ tone: 'info', title: 'نشانی تحویل لازم است', description: message });
      return;
    }
    if (!deliverySlot) {
      const message = 'برای ادامه، زمان پیشنهادی تحویل را انتخاب کن.';
      setCheckoutError(message);
      setOpenCards((current) => ({ ...current, delivery: true }));
      window.setTimeout(() => {
        document.getElementById('delivery-step')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 70);
      toast({ tone: 'info', title: 'زمان تحویل لازم است', description: message });
      return;
    }
    if (sessionLoading) {
      setCheckoutError('در حال بررسی حساب کاربری هستیم؛ یک لحظه صبر کن و دوباره بزن.');
      return;
    }
    if (!user) {
      setPendingCheckout(true);
      setCheckoutError('برای نهایی‌کردن سفارش، وارد حساب شو یا ثبت‌نام کن.');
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
    if (status === 'PAYMENT_FAILED') {
      toast({ tone: 'error', title: 'پرداخت تأیید نشد', description: 'شماره کارت را بررسی کن و دوباره تلاش کن.' });
    }
  };

  if (paidOrder) {
    return (
      <main id="main" className="vk-cart-page">
        <div className="section-shell vk-result-wrap">
          <section className="vk-result-card is-success" aria-labelledby="paid-title">
            <span className="vk-result-icon" aria-hidden="true">
              <CheckCircle2 size={36} />
            </span>
            <span className="vk-kicker">پرداخت تأیید شد</span>
            <h1 id="paid-title">خریدت کامل شد</h1>
            <p>
              سفارش شماره <strong dir="ltr">{paidOrder}</strong> پرداخت شد و برای آماده‌سازی به تیم هاون رسید.
            </p>
            <div className="vk-result-actions">
              <Link className="vk-pill vk-pill--solid" href={`/payment/${encodeURIComponent(paidOrder)}`}>
                پیگیری سفارش <ArrowLeft size={16} aria-hidden="true" />
              </Link>
              <Link className="vk-pill vk-pill--glass" href="/account">حساب من</Link>
              <Link className="vk-pill vk-pill--glass" href="/products">ادامه خرید</Link>
            </div>
            <ul className="vk-result-steps">
              <li><CheckCircle2 size={16} aria-hidden="true" /> پرداخت کارت‌به‌کارت ثبت شد</li>
              <li><PackageCheck size={16} aria-hidden="true" /> بسته‌بندی و ارسال در ۲۴ ساعت کاری</li>
              <li><ShieldCheck size={16} aria-hidden="true" /> تعویض تا ۷ روز بعد از تحویل</li>
            </ul>
          </section>
        </div>
        <VibeToaster offset="cart" />
      </main>
    );
  }

  if (placedOrder) {
    return (
      <main id="main" className="vk-cart-page">
        <div className="section-shell vk-result-wrap">
          <section className="vk-result-card vk-order-card" aria-labelledby="placed-title">
            <span className="vk-result-icon" aria-hidden="true">
              <CheckCircle2 size={32} />
            </span>
            <span className="vk-kicker">سفارش ثبت شد</span>
            <h1 id="placed-title">ممنون از خریدت!</h1>
            <p>
              سفارش شماره <strong dir="ltr">{placedOrder}</strong> ثبت شد. برای تکمیل خرید، پرداختش کن.
            </p>
            <CardPaymentSection orderNumber={placedOrder} amountToman={placedTotal} onStatusChange={handlePaymentStatusChange} />
            {paymentStatus === null ? (
              <Link className="vk-pill vk-pill--glass" href="/products">
                ادامه خرید <ArrowLeft size={16} aria-hidden="true" />
              </Link>
            ) : null}
          </section>
        </div>
        <VibeToaster offset="cart" />
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main id="main" className="vk-cart-page">
        <div className="section-shell">
          <nav className="vk-crumb" aria-label="مسیر صفحه">
            <Link href="/">هاون</Link>
            <span aria-hidden="true">/</span>
            <span>سبد خرید</span>
          </nav>
          <div className="vk-cart-empty">
            <span className="vk-cart-empty-icon" aria-hidden="true">
              <ShoppingBag size={30} />
            </span>
            <h1>سبد خریدت خالی است</h1>
            <p>مدل دلخواهت را از فروشگاه انتخاب کن و به سبد خرید اضافه کن.</p>
            <div className="vk-cart-empty-actions">
              <Link className="vk-pill vk-pill--solid" href="/products">
                دیدن محصولات <ArrowLeft size={16} aria-hidden="true" />
              </Link>
              <Link className="vk-pill vk-pill--glass" href="/products?saved=1">دیدن علاقه‌مندی‌ها</Link>
            </div>
          </div>
        </div>
        <VibeToaster offset="cart" />
      </main>
    );
  }

  const summaryBody = (
    <>
      <div className="vk-summary-rows">
        <div className="vk-summary-row">
          <span>تعداد اقلام</span>
          <span>{totalItems.toLocaleString('fa-IR')} عدد</span>
        </div>
        <div className="vk-summary-row">
          <span>جمع کالاها</span>
          <span>{formatToman(financials.subtotalToman)}</span>
        </div>
        <div className="vk-summary-row is-muted">
          <span>مالیات بر ارزش افزوده (۱۰٪)</span>
          <span>{formatToman(financials.vatAmountToman)}</span>
        </div>
        <div className="vk-summary-row is-muted">
          <span>هزینه ارسال</span>
          <span>{shippingFeeToman === 0 ? 'رایگان' : formatToman(financials.shippingFeeToman)}</span>
        </div>
        {freeShippingRemainingToman > 0 ? (
          <p className="vk-summary-ship-note">
            با {formatToman(freeShippingRemainingToman)} خرید بیشتر، ارسال رایگان می‌شود.
          </p>
        ) : null}
        {appliedCoupon ? (
          <div className="vk-summary-row vk-summary-discount">
            <span><Tag size={14} aria-hidden="true" /> تخفیف {appliedCoupon.code}</span>
            <strong>− {formatToman(financials.couponDiscountToman)}</strong>
          </div>
        ) : null}
      </div>
      <div className="vk-summary-total">
        <span>مبلغ قابل پرداخت</span>
        <strong>{formatToman(financials.finalPayableToman)}</strong>
      </div>

      {!user && !sessionLoading ? (
        <div className="vk-summary-login-note">
          <strong>برای ثبت سفارش وارد حساب شو</strong>
          <span>ورود یا ثبت‌نام چند لحظه بیشتر طول نمی‌کشد.</span>
        </div>
      ) : null}

      {missingSteps.length > 0 ? (
        <p className="vk-summary-pending" id="checkout-pending" role="status">
          برای ادامه این را کامل کن: {missingSteps.join(' و ')}.
        </p>
      ) : null}

      <button
        type="button"
        className="vk-primary-action vk-summary-submit"
        disabled={submitting}
        aria-busy={submitting}
        aria-describedby={missingSteps.length > 0 ? 'checkout-pending' : undefined}
        onClick={() => void handleSubmit()}
      >
        {submitting ? (
          <Loader2 size={17} className="vk-spin" aria-hidden="true" />
        ) : (
          <CreditCard size={17} aria-hidden="true" />
        )}
        <span>
          {submitting
            ? 'در حال ثبت سفارش…'
            : missingSteps.length > 0
              ? 'ادامه: کامل‌کردن اطلاعات تحویل'
              : user
                ? 'ثبت سفارش با کارت‌به‌کارت'
                : 'ورود یا ثبت‌نام و ادامه'}
        </span>
        {!submitting && <ArrowLeft size={16} aria-hidden="true" />}
      </button>

      <ul className="vk-summary-notes">
        <li><CreditCard size={15} aria-hidden="true" /> پرداخت فقط با کارت‌به‌کارت انجام می‌شود</li>
        <li><MapPin size={15} aria-hidden="true" /> {selectedAddress ? `تحویل به ${selectedAddress.title}` : 'نشانی تحویل را انتخاب کن'}</li>
        <li><PackageCheck size={15} aria-hidden="true" /> زمان درخواستی تحویل در سفارش ثبت می‌شود</li>
        <li><ShieldCheck size={15} aria-hidden="true" /> پرداخت پس از ثبت سفارش انجام می‌شود</li>
      </ul>
    </>
  );

  return (
    <main id="main" className="vk-cart-page">
      <div className="section-shell">
        <nav className="vk-crumb" aria-label="مسیر صفحه">
          <Link href="/">هاون</Link>
          <span aria-hidden="true">/</span>
          <span>سبد خرید</span>
        </nav>

        <header className="vk-cart-head">
          <div>
            <span className="vk-kicker">مرور سفارش</span>
            <h1>سبد خرید</h1>
            <p>{totalItems.toLocaleString('fa-IR')} قلم کالا در سبد خرید</p>
          </div>
          <Link href="/products" className="vk-pill vk-pill--glass vk-cart-continue">
            ادامه خرید <ArrowLeft size={15} aria-hidden="true" />
          </Link>
        </header>

        <div className="vk-cart-layout">
          <div className="vk-cart-main">
            <section className="vk-cart-items-card" aria-label="اقلام سبد خرید">
              <header className="vk-cart-items-head">
                <h2>اقلام سبد</h2>
                <span>{totalItems.toLocaleString('fa-IR')} کالا</span>
              </header>
              <div className="vk-cart-items">
                {items.map((item) => (
                  <article key={item.variantId} className="vk-cart-item">
                    <Link href={`/products/${item.slug}`} className="vk-cart-item-media">
                      <Image src={item.image} alt={item.name} fill sizes="(max-width: 700px) 86px, 112px" />
                    </Link>
                    <div className="vk-cart-item-info">
                      <Link href={`/products/${item.slug}`} className="vk-cart-item-name">
                        {item.name}
                      </Link>
                      <div className="vk-cart-item-meta">
                        <span className="vk-cart-chip">
                          <i style={{ background: item.colorHex }} aria-hidden="true" />
                          {item.colorName ? `رنگ: ${item.colorName}` : 'رنگ'}
                        </span>
                        <span className="vk-cart-chip">سایز {item.size}</span>
                      </div>
                      <span className="vk-cart-unit-price">قیمت واحد: {formatToman(item.unitPrice)}</span>
                      <button
                        type="button"
                        className="vk-cart-remove"
                        aria-label={`حذف ${item.name} از سبد خرید`}
                        onClick={() => handleRemoveItem(item.variantId, item.name)}
                      >
                        <Trash2 size={15} aria-hidden="true" /> حذف
                      </button>
                    </div>
                    <div className="vk-cart-item-side">
                      <div className="vk-cart-qty">
                        <NumberField
                          value={item.quantity}
                          onChange={(next) => setQuantity(item.variantId, next)}
                          min={1}
                          max={cartLineLimit(item.stock)}
                          aria-label={`تعداد ${item.name}`}
                          className="vk-cart-qty-field"
                        />
                      </div>
                      <strong className="vk-cart-line-price" key={item.quantity}>
                        {formatToman(item.unitPrice * item.quantity)}
                      </strong>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <div className="vk-checkout-steps">
              <VibeExpandCard
                id="address-step"
                step={selectedAddress ? <Check size={15} /> : '۱'}
                title="نشانی تحویل"
                summary={selectedAddress ? `${selectedAddress.title} · ${selectedAddress.city}` : 'نشانی را انتخاب کن'}
                tone={selectedAddress ? 'done' : 'default'}
                open={openCards.address}
                onToggle={() => toggleCard('address')}
              >
                <p className="vk-step-lead">یکی از نشانی‌های ذخیره‌شده را برای این سفارش انتخاب کن.</p>
                <AddressPicker
                  selectedId={selectedAddressId}
                  onSelect={setSelectedAddressId}
                  onAdded={(address) =>
                    toast({
                      tone: 'success',
                      title: 'نشانی جدید اضافه شد',
                      description: `«${address.title}» برای این سفارش انتخاب شد.`,
                    })
                  }
                />
              </VibeExpandCard>

              <VibeExpandCard
                id="delivery-step"
                step={deliverySlot ? <Check size={15} /> : '۲'}
                title="زمان پیشنهادی تحویل"
                summary={selectedSlot ? `${selectedSlot.label} · ${selectedSlot.window}` : 'بازه‌ای مناسب انتخاب کن'}
                tone={deliverySlot ? 'done' : 'default'}
                open={openCards.delivery}
                onToggle={() => toggleCard('delivery')}
              >
                <p className="vk-step-lead">بازه‌ای را که برای دریافت سفارش مناسب‌تر است انتخاب کن.</p>
                <fieldset id="delivery-time-options" className="vk-delivery-group" aria-label="بازه زمانی تحویل">
                  {DELIVERY_TIME_SLOTS.map((slot) => (
                    <label
                      key={slot.value}
                      className={`vk-delivery-card${deliverySlot === slot.value ? ' is-selected' : ''}`}
                    >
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
                      <span className="vk-delivery-icon" aria-hidden="true">
                        <Clock3 size={17} />
                      </span>
                      <span className="vk-delivery-copy">
                        <strong>{slot.label}</strong>
                        <small>{slot.window}</small>
                      </span>
                      <span className="vk-delivery-radio" aria-hidden="true" />
                    </label>
                  ))}
                </fieldset>
                <p className="vk-delivery-note">این بازه به‌عنوان زمان درخواستی در سفارش ثبت می‌شود.</p>
              </VibeExpandCard>

              <VibeExpandCard
                id="coupon-step"
                step={appliedCoupon ? <Check size={15} /> : '۳'}
                title="کد تخفیف"
                summary={appliedCoupon ? `کد ${appliedCoupon.code} فعال است` : 'اگر کد تخفیف داری واردش کن'}
                tone={appliedCoupon ? 'done' : 'default'}
                open={openCards.coupon}
                onToggle={() => toggleCard('coupon')}
              >
                <p className="vk-step-lead">اگر کد تخفیف داری، اینجا واردش کن.</p>
                <form className="vk-coupon-form" onSubmit={applyCoupon}>
                  <label className="sr-only" htmlFor="checkout-coupon">کد تخفیف</label>
                  <input
                    id="checkout-coupon"
                    className="vk-coupon-input is-ltr"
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
                  <button
                    type="submit"
                    className="vk-primary-action vk-coupon-apply"
                    disabled={couponBusy}
                    aria-busy={couponBusy}
                  >
                    {couponBusy ? (
                      <Loader2 size={16} className="vk-spin" aria-hidden="true" />
                    ) : (
                      <Tag size={15} aria-hidden="true" />
                    )}
                    <span>{couponBusy ? 'در حال بررسی…' : 'اعمال کد'}</span>
                  </button>
                </form>
                {couponMessage ? (
                  <p className={`vk-coupon-feedback ${couponError ? 'is-error' : 'is-success'}`} role="status">
                    {couponError ? (
                      <AlertCircle size={15} aria-hidden="true" />
                    ) : (
                      <CheckCircle2 size={15} aria-hidden="true" />
                    )}
                    <span>{couponMessage}</span>
                  </p>
                ) : null}
              </VibeExpandCard>
            </div>

            {checkoutError ? (
              <div className="vk-alert is-error vk-checkout-alert" role="alert">
                <AlertCircle size={17} aria-hidden="true" />
                <span>{checkoutError}</span>
              </div>
            ) : null}
          </div>

          <aside className="vk-summary-desktop" aria-label="خلاصه سفارش">
            <div className="vk-summary-card">
              <h2>خلاصه سفارش</h2>
              {summaryBody}
            </div>
          </aside>
        </div>
      </div>

      <div className="vk-cart-sticky" aria-label="ادامه ثبت سفارش">
        <div>
          <span>مبلغ قابل پرداخت</span>
          <strong>{formatToman(financials.finalPayableToman)}</strong>
        </div>
        <button
          type="button"
          className="vk-primary-action"
          disabled={submitting}
          aria-busy={submitting}
          onClick={() => void handleSubmit()}
        >
          {submitting ? (
            <Loader2 size={16} className="vk-spin" aria-hidden="true" />
          ) : (
            <CreditCard size={16} aria-hidden="true" />
          )}
          <span>
            {submitting
              ? 'در حال ثبت…'
              : missingSteps.length > 0
                ? 'کامل‌کردن اطلاعات'
                : user
                  ? 'ثبت سفارش'
                  : 'ورود یا ثبت‌نام'}
          </span>
        </button>
      </div>

      <VibeToaster offset="cart" />
    </main>
  );
}
