'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Mail, UserRound } from 'lucide-react';
import { authClient } from '@/lib/auth/client';
import { LoadingButton } from '@/components/ui/loading-button';

interface CurrentUser {
  id?: string;
  name?: string;
  email?: string;
}

/** Maps English auth errors to Persian [what failed] + [next step] copy. */
function toPersianSignupError(message?: string): string {
  const text = (message ?? '').toLowerCase();
  if (text.includes('already') || text.includes('exists') || text.includes('registered')) {
    return 'با این ایمیل قبلاً حساب ساخته شده. وارد حسابت شو یا با ایمیل دیگری ثبت‌نام کن.';
  }
  if (text.includes('password')) {
    return 'رمز عبورت کوتاه یا ضعیف است. دست‌کم ۸ کاراکتر بگذار و دوباره تلاش کن.';
  }
  if (text.includes('email')) {
    return 'ایمیل معتبر نیست. عبارت قبل و بعد از ‎@‎ را بررسی کن.';
  }
  return 'حسابت ساخته نشد. اطلاعاتت را بررسی کن و دوباره تلاش کن.';
}

/** Email + password sign-up backed by Neon Auth. */
export function EmailSignupForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { error: signUpError } = await authClient.signUp.email({ name, email, password });
      if (signUpError) {
        setError(toPersianSignupError(signUpError.message));
        return;
      }
      // Read the authenticated user back from the new session.
      const { data } = await authClient.getSession();
      setUser(data?.user ?? { name, email });
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await authClient.signOut();
    setUser(null);
    setName('');
    setEmail('');
    setPassword('');
  };

  return (
    <main id="main" className="section-shell auth-page">
      <div className="auth-card">
        <span className="auth-icon"><UserRound size={23} /></span>
        <span className="eyebrow">حساب هاون</span>

        {user ? (
          <>
            <h1>حسابت ساخته شد</h1>
            <p>از این به بعد با ایمیل و رمز عبورت وارد می‌شوی.</p>
            <div className="account-card">
              <h2><Check size={18} /> حساب تو</h2>
              <dl className="auth-form">
                <div>
                  <dt>نام</dt>
                  <dd dir="auto">{user.name || '—'}</dd>
                </div>
                <div>
                  <dt>ایمیل</dt>
                  <dd dir="ltr">{user.email}</dd>
                </div>
              </dl>
            </div>
            <LoadingButton fullWidth type="button" onClick={signOut}>
              خروج از حساب
            </LoadingButton>
          </>
        ) : (
          <>
            <h1>ثبت‌نام با ایمیل</h1>
            <p>با ایمیل و رمز عبور حساب هاون بساز؛ سفارش‌ها و علاقه‌مندی‌هایت یک‌جا می‌مانند.</p>
            <form className="auth-form" onSubmit={submit}>
              <label>
                <span>نام</span>
                <input
                  id="signup-name"
                  dir="auto"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="نام و نام خانوادگی"
                  required
                />
              </label>
              <label>
                <span>ایمیل</span>
                <input
                  id="signup-email"
                  dir="ltr"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </label>
              <label>
                <span>رمز عبور</span>
                <input
                  id="signup-password"
                  dir="ltr"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="حداقل ۸ کاراکتر"
                  required
                />
              </label>
              <LoadingButton
                fullWidth
                disabled={busy}
                loading={busy}
                loadingText="در حال ساخت حساب..."
                type="submit"
                rightIcon={<ArrowLeft size={16} />}
              >
                <Mail size={16} /> ساخت حساب
              </LoadingButton>
            </form>
          </>
        )}

        {error && <div className="form-error" role="alert">{error}</div>}

        <Link href="/login" className="auth-back">
          قبلاً حساب داری؟ ورود با شماره موبایل
        </Link>
        <Link href="/products" className="auth-back">
          بازگشت به فروشگاه
        </Link>
      </div>
    </main>
  );
}
