'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Heart, LogOut, MapPin, Package, ShieldCheck, UserRound } from '@/components/ui/hugeicons';
import Link from 'next/link';
import { useSaved } from '@/components/ui/retail-client';
import { AccountPageSkeleton } from '@/components/ui/skeletons';
import { LoadingButton } from '@/components/ui/loading-button';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';
import { FieldError, FormAlert, focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { useOrderHistory } from '@/lib/client/orders';
import { formatToman } from '@/lib/iranian/currency';
import { toAsciiDigits, isValidIranianNationalCode } from '@/lib/iranian/national-code';
import { orderStatusLabel, orderStatusTone, type OrderStatus } from '@/lib/admin/order-status';
import { products as previewProducts } from '@/lib/mock-products';
import { AddressManager } from '@/components/ui/address-book';
import {
  EmailSignupPanel,
  ForgotPasswordPanel,
  OtpAuthPanel,
  useAuthModal,
  useSession,
  type AuthMode,
  type SessionUser,
} from '@/components/ui/auth-modal';

export { useSession } from '@/components/ui/auth-modal';
export type { SessionUser } from '@/components/ui/auth-modal';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type ProfileField = 'name' | 'email' | 'nationalCode';

interface FavoriteProduct {
  slug: string;
  title: string;
}

interface Profile {
  name: string;
  email: string;
  nationalCode: string;
}

const PROFILE_KEY = 'haven-profile';

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? 'null');
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

const emptyProfile: Profile = { name: '', email: '', nationalCode: '' };

/** Login, sign-up and account-recovery pages: same panels the auth modal shows. */
export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');
  const onDone = useCallback(() => {
    router.push('/account');
    router.refresh();
  }, [router]);

  return (
    <main id="main" className="section-shell auth-page">
      <div className="auth-card">
        {mode === 'login' && <OtpAuthPanel variant="page" onModeChange={setMode} onDone={onDone} />}
        {mode === 'signup' && <EmailSignupPanel variant="page" onModeChange={setMode} onDone={onDone} />}
        {mode === 'forgot' && <ForgotPasswordPanel variant="page" onModeChange={setMode} onDone={onDone} />}
      </div>

      <aside className="auth-aside">
        <span className="eyebrow">چرا هاون؟</span>
        <h2>خرید راحت، بدون دردسر</h2>
        <ul>
          <li><Heart size={18} /><span><strong>علاقه‌مندی‌ها</strong>انتخاب‌هایت را ذخیره کن و بعداً برگرد.</span></li>
          <li><Package size={18} /><span><strong>پیگیری سفارش</strong>همه سفارش‌هایت را یک‌جا ببین.</span></li>
          <li><MapPin size={18} /><span><strong>آدرس‌های ذخیره‌شده</strong>موقع خرید فقط آدرست را انتخاب کن.</span></li>
          <li><ShieldCheck size={18} /><span><strong>پرداخت مطمئن</strong>وضعیت پرداخت و سفارش را از حساب پیگیری کن.</span></li>
        </ul>
      </aside>
    </main>
  );
}

/** Customer dashboard: profile, orders, favorites and the address book. */
export function AccountView() {
  const router = useRouter();
  const { user, loading, logout } = useSession();
  const { openAuth } = useAuthModal();
  const { orders, refresh: refreshOrders } = useOrderHistory();
  const { saved } = useSaved();
  const [liveProducts, setLiveProducts] = useState<FavoriteProduct[] | null>(null);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileMessageIsError, setProfileMessageIsError] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const { errors: profileErrors, setAll: setProfileErrors } = useFieldErrors<ProfileField>();

  useEffect(() => {
    let cancelled = false;
    fetch('/api/products', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { products: [] }))
      .then((body) => {
        if (cancelled) return;
        const list = Array.isArray(body?.products) ? body.products : [];
        setLiveProducts(list.map((item: { slug?: string; title?: string; name?: string }) => ({
          slug: item.slug ?? '',
          title: item.title ?? item.name ?? '',
        })));
      })
      .catch(() => { if (!cancelled) setLiveProducts([]); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!user) return;
    void refreshOrders();
  }, [user, refreshOrders]);

  useEffect(() => {
    if (!user) return;
    setProfile((current) => ({
      ...readJson<Profile>(PROFILE_KEY, emptyProfile),
      name: current.name || user.name,
    }));
  }, [user]);

  if (loading) {
    return (
      <main id="main" className="section-shell account-page">
        <AccountPageSkeleton />
      </main>
    );
  }

  if (!user) {
    return (
      <main id="main" className="section-shell auth-page">
        <div className="auth-card">
          <span className="auth-icon"><UserRound size={23} /></span>
          <span className="eyebrow">حساب هاون</span>
          <h2>هنوز وارد حساب نشدی</h2>
          <p>برای دیدن سفارش‌ها، علاقه‌مندی‌ها و آدرس‌هایت وارد حساب شو.</p>
          <VibeButton
            variant="default"
            className="primary-button"
            type="button"
            onClick={() => openAuth('login')}
          >
            ورود به حساب
            <ArrowLeft size={16} />
          </VibeButton>
          <Link className="auth-back" href="/products">بازگشت به فروشگاه</Link>
        </div>
      </main>
    );
  }

  const saveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setProfileMessage('');
    setProfileMessageIsError(false);

    const next: Partial<Record<ProfileField, string>> = {};
    const name = profile.name.trim();
    const email = profile.email.trim();
    const nationalCode = toAsciiDigits(profile.nationalCode).replace(/\D/g, '');

    if (!name) next.name = 'نام و نام خانوادگی را وارد کن.';
    else if (name.length < 2) next.name = 'نام باید دست‌کم ۲ حرف باشد.';
    else if (name.length > 60) next.name = 'نام حداکثر ۶۰ کاراکتر است؛ کوتاه‌تر بنویس.';

    if (email && !EMAIL_PATTERN.test(email)) {
      next.email = 'ایمیل معتبر نیست؛ مثل name@example.com.';
    }

    if (nationalCode && !isValidIranianNationalCode(nationalCode)) {
      next.nationalCode = 'کد ملی معتبر نیست؛ ۱۰ رقم را بدون فاصله وارد کن.';
    }

    if (Object.keys(next).length > 0) {
      setProfileErrors(next);
      focusFirstInvalid(form);
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...profile, name, email, nationalCode }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setProfileMessageIsError(true);
        setProfileMessage(body.error ?? 'نمایه ذخیره نشد. اطلاعاتت را بررسی کن و دوباره تلاش کن.');
        return;
      }
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(body.profile));
      setProfileMessage('نمایه‌ات ذخیره شد.');
    } catch {
      setProfileMessageIsError(true);
      setProfileMessage('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setSavingProfile(false);
    }
  };

  const favoriteSource =
    liveProducts && liveProducts.length > 0
      ? liveProducts
      : previewProducts.map((product) => ({ slug: product.slug, title: product.name }));
  const savedProducts = favoriteSource.filter((product) => saved.includes(product.slug));
  const displayName = profile.name || user.name || 'همراه هاون';

  return (
    <main id="main" className="section-shell account-page">
      <header className="account-welcome">
        <span className="profile-avatar"><UserRound size={22} /></span>
        <div>
          <span className="eyebrow">حساب هاون</span>
          <h1>سلام، {displayName}</h1>
          <p dir="ltr">{user.phone}</p>
        </div>
        <VibeButton
          variant="ghost"
          className="ghost-button"
          type="button"
          onClick={async () => {
            await logout();
            router.push('/');
            router.refresh();
          }}
        >
          خروج
          <LogOut size={15} />
        </VibeButton>
      </header>

      <nav className="account-nav" aria-label="بخش‌های حساب">
        <a href="#profile">نمایه من</a>
        <a href="#orders">سفارش‌های من</a>
        <a href="#favorites">علاقه‌مندی‌ها</a>
        <a href="#addresses">آدرس‌های من</a>
      </nav>

      <div className="account-grid">
        <section className="account-card" id="profile">
          <div className="account-card-head">
            <h2><UserRound size={17} /> نمایه من</h2>
            <span>اطلاعات شخصی</span>
          </div>
          <form onSubmit={saveProfile} className="account-form" noValidate>
            <label>
              <span>نام و نام خانوادگی</span>
              <Input
                id="profile-name"
                value={profile.name}
                onChange={(e) => {
                  setProfile({ ...profile, name: e.target.value });
                  setProfileErrors((current) => {
                    if (!current.name) return current;
                    const rest = { ...current };
                    delete rest.name;
                    return rest;
                  });
                }}
                placeholder="نام تو"
                aria-invalid={Boolean(profileErrors.name) || undefined}
                aria-describedby={profileErrors.name ? 'profile-name-error' : undefined}
              />
              <FieldError id="profile-name-error">{profileErrors.name}</FieldError>
            </label>
            <label>
              <span>ایمیل (اختیاری)</span>
              <Input
                id="profile-email"
                dir="ltr"
                value={profile.email}
                onChange={(e) => {
                  setProfile({ ...profile, email: e.target.value });
                  setProfileErrors((current) => {
                    if (!current.email) return current;
                    const rest = { ...current };
                    delete rest.email;
                    return rest;
                  });
                }}
                placeholder="name@example.com"
                aria-invalid={Boolean(profileErrors.email) || undefined}
                aria-describedby={profileErrors.email ? 'profile-email-error' : undefined}
              />
              <FieldError id="profile-email-error">{profileErrors.email}</FieldError>
            </label>
            <label>
              <span>کد ملی (اختیاری)</span>
              <Input
                id="profile-national-code"
                dir="ltr"
                inputMode="numeric"
                value={profile.nationalCode}
                onChange={(e) => {
                  setProfile({ ...profile, nationalCode: toAsciiDigits(e.target.value).replace(/\D/g, '').slice(0, 10) });
                  setProfileErrors((current) => {
                    if (!current.nationalCode) return current;
                    const rest = { ...current };
                    delete rest.nationalCode;
                    return rest;
                  });
                }}
                placeholder="0101234567"
                aria-invalid={Boolean(profileErrors.nationalCode) || undefined}
                aria-describedby={profileErrors.nationalCode ? 'profile-national-code-error' : undefined}
              />
              <FieldError id="profile-national-code-error">{profileErrors.nationalCode}</FieldError>
            </label>
            <LoadingButton
              disabled={savingProfile}
              loading={savingProfile}
              loadingText="در حال ذخیره..."
              type="submit"
            >
              ذخیره تغییرات
            </LoadingButton>
            {profileMessage && (
              profileMessageIsError
                ? <FormAlert>{profileMessage}</FormAlert>
                : <p className="account-note" role="status"><Check size={13} /> {profileMessage}</p>
            )}
          </form>
        </section>

        <section className="account-card" id="orders">
          <div className="account-card-head">
            <h2><Package size={17} /> سفارش‌های من</h2>
            <span>{orders.length.toLocaleString('fa-IR')} سفارش</span>
          </div>
          {orders.length === 0 ? (
            <div className="account-empty">
              <Package size={26} />
              <p>هنوز سفارشی ثبت نکردی.</p>
              <Link href="/products" className="text-link">دیدن محصولات <ArrowLeft size={14} /></Link>
            </div>
          ) : (
            <div className="account-order-list">
              {orders.map((order) => (
                <article key={order.orderNumber} className="account-order">
                  <div>
                    <Link
                      className="account-order-link"
                      href={`/payment/${encodeURIComponent(order.orderNumber)}`}
                      dir="ltr"
                      aria-label={`پیگیری سفارش ${order.orderNumber}`}
                    >
                      {order.orderNumber}
                    </Link>
                    <span>{new Date(order.createdAt).toLocaleDateString('fa-IR')}</span>
                    <span className="account-order-items">
                      {order.items.reduce((sum, item) => sum + item.quantity, 0).toLocaleString('fa-IR')} قلم
                    </span>
                    {order.canPay ? (
                      <span className="account-order-action">پرداخت را کامل کن</span>
                    ) : null}
                  </div>
                  <span className={`account-status tone-${orderStatusTone(order.status)}`}>
                    {orderStatusLabel(order.status)}
                  </span>
                  <strong>{formatToman(order.totalToman)}</strong>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="account-card" id="favorites">
          <div className="account-card-head">
            <h2><Heart size={17} /> علاقه‌مندی‌ها</h2>
            <span>{savedProducts.length.toLocaleString('fa-IR')} محصول</span>
          </div>
          {savedProducts.length === 0 ? (
            <div className="account-empty">
              <Heart size={26} />
              <p>هنوز محصولی ذخیره نکردی.</p>
              <Link href="/products" className="text-link">دیدن محصولات <ArrowLeft size={14} /></Link>
            </div>
          ) : (
            <ul className="account-saved-list">
              {savedProducts.slice(0, 5).map((product) => (
                <li key={product.slug}>
                  <Link href={`/products/${product.slug}`}>{product.title}</Link>
                </li>
              ))}
            </ul>
          )}
          <Link className="text-link" href="/products?saved=1">دیدن تمام علاقه‌مندی‌ها <ArrowLeft size={14} /></Link>
        </section>

        <section className="account-card" id="addresses">
          <div className="account-card-head">
            <h2><MapPin size={17} /> آدرس‌های من</h2>
            <span>افزودن، ویرایش و حذف</span>
          </div>
          <AddressManager />
        </section>
      </div>

      <p className="account-security"><ShieldCheck size={14} /> ورودت با کد یک‌بارمصرف انجام می‌شود؛ رمز عبور لازم نیست.</p>
    </main>
  );
}
