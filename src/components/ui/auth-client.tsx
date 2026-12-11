'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Heart, LogOut, MapPin, Package, ShieldCheck, Truck, UserRound } from 'lucide-react';
import { useSaved } from '@/components/ui/retail-client';
import { AccountPageSkeleton } from '@/components/ui/skeletons';
import { LoadingButton } from '@/components/ui/loading-button';
import { useOrderHistory } from '@/lib/client/orders';
import { formatToman } from '@/lib/iranian/currency';
import { isValidIranianMobile } from '@/lib/iranian/phone-number';
import { orderStatusLabel, orderStatusTone, type OrderStatus } from '@/lib/admin/order-status';
import { products as previewProducts } from '@/lib/mock-products';

interface FavoriteProduct {
  slug: string;
  title: string;
}

export interface SessionUser {
  phone: string;
  name: string;
}

interface Profile {
  name: string;
  email: string;
  nationalCode: string;
}

interface Address {
  id: string;
  title: string;
  recipientName: string;
  recipientPhone: string;
  city: string;
  postalCode: string;
  addressLine: string;
}

const PROFILE_KEY = 'haven-profile';
const ADDRESSES_KEY = 'haven-addresses';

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
const emptyAddress: Address = {
  id: '',
  title: '',
  recipientName: '',
  recipientPhone: '',
  city: '',
  postalCode: '',
  addressLine: '',
};

/** Fetches the signed session on mount and exposes refresh/logout helpers. */
export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/me');
      setUser(response.ok ? ((await response.json()) as { user: SessionUser }).user : null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  return { user, loading, refresh, logout };
}

/** Two-step passwordless login (phone → 6-digit code). */
export function LoginForm() {
  const router = useRouter();
  const { refresh } = useSession();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? 'کد تأیید ارسال نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
        return;
      }
      setPhone(body.phone ?? phone);
      setDevCode(body.devCode ?? null);
      setStep('code');
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(body.error ?? 'کد تأیید نشد. دوباره بررسی کن یا کد تازه بگیر.');
        return;
      }
      await refresh();
      router.push('/account');
      router.refresh();
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main id="main" className="section-shell auth-page">
      <div className="auth-card">
        <span className="auth-icon"><UserRound size={23} /></span>
        <span className="eyebrow">حساب هاون</span>
        <h1>{step === 'phone' ? 'ورود به حساب هاون' : 'کد تأیید را وارد کن'}</h1>
        <p>
          {step === 'phone' ? (
            'با شماره موبایلت وارد شو؛ بدون رمز عبور و فقط با یک کد تأیید.'
          ) : (
            <>
              کد ۶ رقمی ارسال‌شده به <bdi dir="ltr">{phone}</bdi> را وارد کن.
            </>
          )}
        </p>

        {step === 'phone' ? (
          <form className="auth-form" onSubmit={send}>
            <label>
              <span>شماره موبایل</span>
              <input
                id="login-phone"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="09121234567"
                required
              />
            </label>
            <LoadingButton
              fullWidth
              disabled={busy}
              loading={busy}
              loadingText="در حال ارسال..."
              type="submit"
              rightIcon={<ArrowLeft size={16} />}
            >
              دریافت کد تأیید
            </LoadingButton>
          </form>
        ) : (
          <form className="auth-form" onSubmit={verify}>
            <label>
              <span>کد تأیید</span>
              <input
                id="login-code"
                className="code-input"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
                placeholder="••••••"
                required
              />
            </label>
            <LoadingButton
              fullWidth
              disabled={busy || code.length !== 6}
              loading={busy}
              loadingText="در حال تأیید..."
              type="submit"
              rightIcon={<ArrowLeft size={16} />}
            >
              ورود به حساب
            </LoadingButton>
            <button
              className="text-link"
              type="button"
              onClick={() => {
                setStep('phone');
                setCode('');
                setError('');
              }}
            >
              تغییر شماره موبایل
            </button>
          </form>
        )}

        {devCode && (
          <small className="auth-preview-code">
            حالت پیش‌نمایش: کد تأیید تو <b dir="ltr">{devCode}</b> است (دریافت پیامک غیرفعال است).
          </small>
        )}
        {error && <div className="form-error" role="alert">{error}</div>}

        <Link href="/signup" className="auth-back">
          حساب نداری؟ ثبت‌نام با ایمیل و رمز عبور
        </Link>
        <Link href="/products" className="auth-back">
          بازگشت به فروشگاه
        </Link>
      </div>

      <aside className="auth-aside">
        <span className="eyebrow">چرا هاون؟</span>
        <h2>خرید راحت، بدون دردسر</h2>
        <ul>
          <li><Truck size={18} /><span><strong>ارسال سریع</strong>سفارش‌ها در ۲۴ ساعت کاری ارسال می‌شوند.</span></li>
          <li><Package size={18} /><span><strong>پیگیری سفارش</strong>همه سفارش‌هایت را یک‌جا ببین.</span></li>
          <li><Heart size={18} /><span><strong>علاقه‌مندی‌ها</strong>انتخاب‌هایت را ذخیره کن و بعداً برگرد.</span></li>
          <li><ShieldCheck size={18} /><span><strong>پرداخت امن</strong>خرید مطمئن با ضمانت اصالت کالا.</span></li>
        </ul>
      </aside>
    </main>
  );
}

/** Customer dashboard: profile, orders, favorites and saved addresses. */
export function AccountView() {
  const router = useRouter();
  const { user, loading, logout } = useSession();
  const { orders } = useOrderHistory();
  const { saved } = useSaved();
  const [liveProducts, setLiveProducts] = useState<FavoriteProduct[] | null>(null);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileMessageIsError, setProfileMessageIsError] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressDraft, setAddressDraft] = useState<Address>(emptyAddress);
  const [addressError, setAddressError] = useState('');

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
    setProfile((current) => ({
      ...readJson<Profile>(PROFILE_KEY, emptyProfile),
      name: current.name || user.name,
    }));
    setAddresses(readJson<Address[]>(ADDRESSES_KEY, []));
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
          <h1>هنوز وارد حساب نشدی</h1>
          <p>برای دیدن سفارش‌ها، علاقه‌مندی‌ها و نمایه‌ات وارد حساب شو.</p>
          <Link className="primary-button" href="/login">
            ورود به حساب
            <ArrowLeft size={16} />
          </Link>
          <Link href="/products" className="auth-back">بازگشت به فروشگاه</Link>
        </div>
      </main>
    );
  }

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileMessage('');
    setProfileMessageIsError(false);
    try {
      const response = await fetch('/api/account/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setProfileMessageIsError(true);
        setProfileMessage(body.error ?? 'نمایه ذخیره نشد. تغییراتت را بررسی کن و دوباره تلاش کن.');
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

  const addAddress = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidIranianMobile(addressDraft.recipientPhone)) {
      setAddressError('شماره موبایل گیرنده معتبر نیست. یک شماره مثل ۰۹۱۲۱۲۳۴۵۶۷ وارد کن.');
      return;
    }
    if (!addressDraft.title.trim() || !addressDraft.city.trim() || !addressDraft.addressLine.trim()) {
      setAddressError('عنوان، شهر و آدرس را کامل کن.');
      return;
    }
    const next = [{ ...addressDraft, id: crypto.randomUUID() }, ...addresses];
    setAddresses(next);
    window.localStorage.setItem(ADDRESSES_KEY, JSON.stringify(next));
    setAddressDraft(emptyAddress);
    setAddressError('');
  };

  const removeAddress = (id: string) => {
    const next = addresses.filter((address) => address.id !== id);
    setAddresses(next);
    window.localStorage.setItem(ADDRESSES_KEY, JSON.stringify(next));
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
        <button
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
        </button>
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
          <form onSubmit={saveProfile} className="account-form">
            <label>
              <span>نام و نام خانوادگی</span>
              <input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} placeholder="نام تو" required />
            </label>
            <label>
              <span>ایمیل (اختیاری)</span>
              <input dir="ltr" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="name@example.com" />
            </label>
            <label>
              <span>کد ملی (اختیاری)</span>
              <input dir="ltr" value={profile.nationalCode} onChange={(e) => setProfile({ ...profile, nationalCode: e.target.value })} placeholder="0101234567" />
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
                ? <p className="form-error" role="alert">{profileMessage}</p>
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
                    <strong dir="ltr">{order.orderNumber}</strong>
                    <span>{new Date(order.createdAt).toLocaleDateString('fa-IR')}</span>
                    <span className="account-order-items">
                      {order.items.reduce((sum, item) => sum + item.quantity, 0).toLocaleString('fa-IR')} قلم
                    </span>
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
            <span>{addresses.length.toLocaleString('fa-IR')} آدرس</span>
          </div>
          {addresses.length > 0 && (
            <ul className="account-address-list">
              {addresses.map((address) => (
                <li key={address.id}>
                  <div>
                    <strong>{address.title}</strong>
                    <span>{address.city} — {address.recipientName}</span>
                  </div>
                  <button type="button" className="text-link" onClick={() => removeAddress(address.id)}>حذف</button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addAddress} className="account-form address-form">
            <label>
              <span>عنوان آدرس</span>
              <input value={addressDraft.title} onChange={(e) => setAddressDraft({ ...addressDraft, title: e.target.value })} placeholder="مثلاً خانه" required />
            </label>
            <label>
              <span>نام گیرنده</span>
              <input value={addressDraft.recipientName} onChange={(e) => setAddressDraft({ ...addressDraft, recipientName: e.target.value })} placeholder="نام گیرنده" required />
            </label>
            <label>
              <span>شماره موبایل گیرنده</span>
              <input dir="ltr" value={addressDraft.recipientPhone} onChange={(e) => setAddressDraft({ ...addressDraft, recipientPhone: e.target.value })} placeholder="09121234567" required />
            </label>
            <label>
              <span>شهر</span>
              <input value={addressDraft.city} onChange={(e) => setAddressDraft({ ...addressDraft, city: e.target.value })} placeholder="شهر" required />
            </label>
            <label>
              <span>کد پستی</span>
              <input dir="ltr" value={addressDraft.postalCode} onChange={(e) => setAddressDraft({ ...addressDraft, postalCode: e.target.value })} placeholder="کد پستی" />
            </label>
            <label>
              <span>آدرس کامل</span>
              <input value={addressDraft.addressLine} onChange={(e) => setAddressDraft({ ...addressDraft, addressLine: e.target.value })} placeholder="خیابان، کوچه، پلاک" required />
            </label>
            {addressError && <div className="form-error" role="alert">{addressError}</div>}
            <button className="ghost-button" type="submit">افزودن آدرس</button>
          </form>
        </section>
      </div>

      <p className="account-security"><ShieldCheck size={14} /> ورودت با کد یک‌بارمصرف انجام می‌شود؛ رمز عبور لازم نیست.</p>
    </main>
  );
}
