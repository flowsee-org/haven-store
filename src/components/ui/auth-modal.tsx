'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { ArrowLeft, KeyRound, Mail, UserRound, X } from '@/components/ui/hugeicons';
import Link from 'next/link';
import { authClient } from '@/lib/auth/client';
import { LoadingButton } from '@/components/ui/loading-button';
import { Input } from '@/components/ui/input';
import { CodeSlots } from '@/components/ui/code-slots';
import { Button as VibeButton } from '@/components/ui/button';
import { FieldError, FormAlert, focusFirstInvalid, useFieldErrors } from '@/components/ui/form-feedback';
import { toAsciiDigits } from '@/lib/iranian/national-code';
import { isValidIranianMobile } from '@/lib/iranian/phone-number';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ------------------------------------------------------------------ */
/* Shared session store: every component that calls useSession() sees  */
/* the same user, so opening the login modal updates the whole page.   */
/* ------------------------------------------------------------------ */

export interface SessionUser {
  phone: string;
  name: string;
}

type SessionListener = (user: SessionUser | null) => void;

let cachedUser: SessionUser | null = null;
let cacheReady = false;
const sessionListeners = new Set<SessionListener>();

function notifySessionListeners() {
  for (const listener of sessionListeners) listener(cachedUser);
}

async function fetchSessionUser(): Promise<SessionUser | null> {
  try {
    const response = await fetch('/api/auth/me');
    cachedUser = response.ok
      ? ((await response.json()) as { user: SessionUser }).user
      : null;
  } catch {
    cachedUser = null;
  }
  cacheReady = true;
  notifySessionListeners();
  return cachedUser;
}

/** Reads the signed session once and keeps every subscriber in sync. */
export function useSession() {
  const [user, setUser] = useState<SessionUser | null>(cacheReady ? cachedUser : null);
  const [loading, setLoading] = useState(!cacheReady);

  useEffect(() => {
    const listener: SessionListener = (next) => {
      setUser(next);
      setLoading(false);
    };
    sessionListeners.add(listener);
    if (!cacheReady) void fetchSessionUser();
    else {
      setUser(cachedUser);
      setLoading(false);
    }
    return () => {
      sessionListeners.delete(listener);
    };
  }, []);

  const refresh = useCallback(async () => {
    await fetchSessionUser();
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      cachedUser = null;
      cacheReady = true;
      notifySessionListeners();
    }
  }, []);

  return { user, loading, refresh, logout };
}

/* ------------------------------------------------------------------ */
/* OTP flow (phone → 6-digit code), shared by login and recovery.      */
/* ------------------------------------------------------------------ */

interface OtpFlow {
  step: 'phone' | 'code';
  phone: string;
  code: string;
  devCode: string | null;
  error: string;
  busy: boolean;
  errors: Partial<Record<'phone' | 'code', string>>;
  setPhone: (value: string) => void;
  setCode: (value: string) => void;
  send: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  verify: (event?: FormEvent<HTMLFormElement>, completedCode?: string) => Promise<void>;
  backToPhone: () => void;
}

function useOtpFlow(onSignedIn: () => void | Promise<void>): OtpFlow {
  const { refresh } = useSession();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const verifyInFlight = useRef(false);
  const { errors, setError: setFieldError, clearError } = useFieldErrors<'phone' | 'code'>();

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');

    if (!phone.trim()) {
      setFieldError('phone', 'شماره موبایل را وارد کن.');
      focusFirstInvalid(form);
      return;
    }
    if (!isValidIranianMobile(phone)) {
      setFieldError('phone', 'شماره موبایل معتبر نیست؛ مثل 09121234567.');
      focusFirstInvalid(form);
      return;
    }

    clearError('phone');
    setBusy(true);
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

  const verify = async (event?: FormEvent<HTMLFormElement>, completedCode?: string) => {
    event?.preventDefault();
    const form = event?.currentTarget;
    setError('');

    const codeToVerify = toAsciiDigits(completedCode ?? code).replace(/\D/g, '').slice(0, 6);
    if (!/^\d{6}$/.test(codeToVerify)) {
      setFieldError('code', 'کد تأیید باید ۶ رقم باشد.');
      if (form) focusFirstInvalid(form);
      return;
    }
    if (verifyInFlight.current) return;

    verifyInFlight.current = true;
    clearError('code');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, code: codeToVerify }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        setFieldError('code', body.error ?? 'کد تأیید نشد. دوباره بررسی کن یا کد تازه بگیر.');
        return;
      }
      await refresh();
      await onSignedIn();
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      verifyInFlight.current = false;
      setBusy(false);
    }
  };

  const backToPhone = useCallback(() => {
    setStep('phone');
    setCode('');
    setError('');
    clearError('code');
  }, [clearError]);

  return {
    step,
    phone,
    code,
    devCode,
    error,
    busy,
    errors,
    setPhone: (value: string) => {
      setPhone(value);
      clearError('phone');
    },
    setCode: (value: string) => {
      setCode(toAsciiDigits(value).replace(/\D/g, ''));
      clearError('code');
    },
    send,
    verify,
    backToPhone,
  };
}

/** The two OTP steps as form fields, with ids namespaced by `idPrefix`. */
function OtpForm({ flow, idPrefix }: { flow: OtpFlow; idPrefix: string }) {
  if (flow.step === 'phone') {
    return (
      <form className="auth-form" onSubmit={flow.send} noValidate>
        <label>
          <span>شماره موبایل</span>
          <Input
            id={`${idPrefix}-phone`}
            dir="ltr"
            inputMode="tel"
            autoComplete="tel"
            value={flow.phone}
            onChange={(event) => flow.setPhone(event.target.value)}
            placeholder="09121234567"
            aria-invalid={Boolean(flow.errors.phone) || undefined}
            aria-describedby={flow.errors.phone ? `${idPrefix}-phone-error` : undefined}
          />
          <FieldError id={`${idPrefix}-phone-error`}>{flow.errors.phone}</FieldError>
        </label>
        <LoadingButton
          fullWidth
          disabled={flow.busy}
          loading={flow.busy}
          loadingText="در حال ارسال..."
          type="submit"
          rightIcon={<ArrowLeft size={16} />}
        >
          دریافت کد تأیید
        </LoadingButton>
      </form>
    );
  }

  return (
    <form className="auth-form" onSubmit={flow.verify} noValidate>
      <label>
        <span>کد تأیید</span>
        <CodeSlots
          inputId={`${idPrefix}-code`}
          label="کد تأیید"
          length={6}
          dir="ltr"
          value={flow.code}
          onChange={flow.setCode}
          onComplete={(completedCode) => {
            void flow.verify(undefined, completedCode);
          }}
          disabled={flow.busy}
          autoFocus
          status={flow.busy ? 'verifying' : flow.errors.code ? 'error' : 'idle'}
          error={flow.errors.code}
          hint="کد ۶ رقمی ارسال‌شده را وارد کن."
        />
      </label>
      <LoadingButton
        fullWidth
        disabled={flow.busy}
        loading={flow.busy}
        loadingText="در حال تأیید..."
        type="submit"
        rightIcon={<ArrowLeft size={16} />}
      >
        ورود به حساب
      </LoadingButton>
      <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={flow.backToPhone}>
        تغییر شماره موبایل
      </VibeButton>
    </form>
  );
}

export type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthPanelProps {
  variant?: 'modal' | 'page';
  onModeChange?: (mode: AuthMode) => void;
  onDone?: () => void;
}

/** Login panel: sign in with the one-time code sent to the user's phone. */
export function OtpAuthPanel({ variant = 'modal', onModeChange, onDone }: AuthPanelProps) {
  const flow = useOtpFlow(async () => {
    onDone?.();
  });

  return (
    <>
      <span className="auth-icon"><UserRound size={23} /></span>
      <span className="eyebrow">حساب هاون</span>
      <h2>{flow.step === 'phone' ? 'ورود به حساب هاون' : 'کد تأیید را وارد کن'}</h2>
      <p>
        {flow.step === 'phone'
          ? 'با شماره موبایلت وارد شو؛ بدون رمز عبور و فقط با یک کد تأیید.'
          : (
            <>
              کد ۶ رقمی ارسال‌شده به <bdi dir="ltr">{flow.phone}</bdi> را وارد کن.
            </>
          )}
      </p>

      <OtpForm flow={flow} idPrefix={variant === 'page' ? 'login' : 'auth-modal-login'} />

      {flow.devCode && (
        <small className="auth-preview-code">
          حالت پیش‌نمایش: کد تأیید تو <b dir="ltr">{flow.devCode}</b> است (دریافت پیامک غیرفعال است).
        </small>
      )}
      <FormAlert>{flow.error}</FormAlert>

      <div className="auth-panel-links">
        <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => onModeChange?.('forgot')}>
          فراموشی رمز یا دسترسی به حسابت؟
        </VibeButton>
        {onModeChange ? (
          <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => onModeChange('signup')}>
            حساب نداری؟ ثبت‌نام
          </VibeButton>
        ) : (
          <Link className="text-link" href="/signup">حساب نداری؟ ثبت‌نام</Link>
        )}
        {variant === 'page' && (
          <Link className="text-link" href="/products">بازگشت به فروشگاه</Link>
        )}
      </div>
    </>
  );
}

/** Email + password sign-up (Neon Auth), shared by the page and the modal. */
export function EmailSignupPanel({ variant = 'modal', onModeChange, onDone }: AuthPanelProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedUp, setSignedUp] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // null while we ask the server; true when the managed email backend is set.
  const [emailAuthAvailable, setEmailAuthAvailable] = useState<boolean | null>(null);
  const { errors, setAll, clearError } = useFieldErrors<'name' | 'email' | 'password'>();
  const phoneFlow = useOtpFlow(async () => {
    onDone?.();
  });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/methods', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { email: true }))
      .then((body: { email?: boolean }) => {
        if (!cancelled) setEmailAuthAvailable(body.email !== false);
      })
      .catch(() => {
        if (!cancelled) setEmailAuthAvailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Without the managed email backend, sign up with the same phone code that
  // signs in: a new number gets a fresh account straight away.
  if (emailAuthAvailable === false) {
    return (
      <>
        <span className="auth-icon"><UserRound size={23} /></span>
        <span className="eyebrow">حساب هاون</span>
        <h2>{phoneFlow.step === 'phone' ? 'ثبت‌نام با شماره موبایل' : 'کد تأیید را وارد کن'}</h2>
        <p>
          {phoneFlow.step === 'phone'
            ? 'شماره موبایلت را وارد کن؛ کد تأیید را می‌فرستیم و حسابت همان لحظه ساخته می‌شود.'
            : (
              <>
                کد ۶ رقمی ارسال‌شده به <bdi dir="ltr">{phoneFlow.phone}</bdi> را وارد کن.
              </>
            )}
        </p>

        <OtpForm flow={phoneFlow} idPrefix={variant === 'page' ? 'signup-otp' : 'auth-modal-signup-otp'} />

        {phoneFlow.devCode && (
          <small className="auth-preview-code">
            حالت پیش‌نمایش: کد تأیید تو <b dir="ltr">{phoneFlow.devCode}</b> است (دریافت پیامک غیرفعال است).
          </small>
        )}
        <FormAlert>{phoneFlow.error}</FormAlert>

        <div className="auth-panel-links">
          {onModeChange ? (
            <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => onModeChange('login')}>
              قبلاً حساب داری؟ ورود
            </VibeButton>
          ) : (
            <Link className="text-link" href="/login">قبلاً حساب داری؟ ورود</Link>
          )}
          {variant === 'page' && (
            <Link className="text-link" href="/products">بازگشت به فروشگاه</Link>
          )}
        </div>
      </>
    );
  }

  /** Maps English auth errors to Persian [what failed] + [next step] copy. */
  const toPersianSignupError = (message?: string): string => {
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
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const next: Partial<Record<'name' | 'email' | 'password', string>> = {};

    if (!trimmedName) next.name = 'نام و نام خانوادگی را وارد کن.';
    else if (trimmedName.length < 2) next.name = 'نام باید دست‌کم ۲ حرف باشد.';

    if (!trimmedEmail) next.email = 'ایمیل را وارد کن.';
    else if (!EMAIL_PATTERN.test(trimmedEmail)) next.email = 'ایمیل معتبر نیست؛ مثل you@example.com.';

    if (!password) next.password = 'رمز عبور را وارد کن.';
    else if (password.length < 8) next.password = 'رمز عبور باید دست‌کم ۸ کاراکتر باشد.';

    if (Object.keys(next).length > 0) {
      setAll(next);
      focusFirstInvalid(form);
      return;
    }

    setAll({});
    setBusy(true);
    try {
      const { error: signUpError } = await authClient.signUp.email({
        name: trimmedName,
        email: trimmedEmail,
        password,
      });
      if (signUpError) {
        setError(toPersianSignupError(signUpError.message));
        return;
      }
      setSignedUp(true);
    } catch {
      setError('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
    } finally {
      setBusy(false);
    }
  };

  if (signedUp) {
    return (
      <>
        <span className="auth-icon"><UserRound size={23} /></span>
        <span className="eyebrow">حساب هاون</span>
        <h2>حسابت ساخته شد</h2>
        <p>از این به بعد با ایمیل و رمز عبورت وارد می‌شوی.</p>
        <LoadingButton fullWidth type="button" onClick={() => onDone?.()}>
          ادامه
          <ArrowLeft size={16} />
        </LoadingButton>
      </>
    );
  }

  return (
    <>
      <span className="auth-icon"><UserRound size={23} /></span>
      <span className="eyebrow">حساب هاون</span>
      <h2>ثبت‌نام با ایمیل</h2>
      <p>با ایمیل و رمز عبور حساب هاون بساز؛ سفارش‌ها و علاقه‌مندی‌هایت یک‌جا می‌مانند.</p>
      <form className="auth-form" onSubmit={submit} noValidate>
        <label>
          <span>نام</span>
          <Input
            id={variant === 'page' ? 'signup-name' : 'auth-modal-signup-name'}
            autoComplete="name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              clearError('name');
            }}
            placeholder="نام و نام خانوادگی"
            aria-invalid={Boolean(errors.name) || undefined}
            aria-describedby={errors.name ? `${variant}-signup-name-error` : undefined}
          />
          <FieldError id={`${variant}-signup-name-error`}>{errors.name}</FieldError>
        </label>
        <label>
          <span>ایمیل</span>
          <Input
            id={variant === 'page' ? 'signup-email' : 'auth-modal-signup-email'}
            dir="ltr"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              clearError('email');
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email) || undefined}
            aria-describedby={errors.email ? `${variant}-signup-email-error` : undefined}
          />
          <FieldError id={`${variant}-signup-email-error`}>{errors.email}</FieldError>
        </label>
        <label>
          <span>رمز عبور</span>
          <Input
            id={variant === 'page' ? 'signup-password' : 'auth-modal-signup-password'}
            dir="ltr"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              clearError('password');
            }}
            placeholder="حداقل ۸ کاراکتر"
            aria-invalid={Boolean(errors.password) || undefined}
            aria-describedby={errors.password ? `${variant}-signup-password-error` : undefined}
          />
          <FieldError id={`${variant}-signup-password-error`}>{errors.password}</FieldError>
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

      <FormAlert>{error}</FormAlert>

      <div className="auth-panel-links">
        {onModeChange ? (
          <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => onModeChange('login')}>
            قبلاً حساب داری؟ ورود با شماره موبایل
          </VibeButton>
        ) : (
          <Link className="text-link" href="/login">قبلاً حساب داری؟ ورود با شماره موبایل</Link>
        )}
        {variant === 'page' && (
          <Link className="text-link" href="/products">بازگشت به فروشگاه</Link>
        )}
      </div>
    </>
  );
}

/**
 * Account recovery. Haven signs people in with a one-time code instead of a
 * password, so "forgot password" here means: enter your phone, get the code,
 * and you are back in your account — no password to reset.
 */
export function ForgotPasswordPanel({ variant = 'modal', onModeChange, onDone }: AuthPanelProps) {
  const flow = useOtpFlow(async () => {
    onDone?.();
  });

  return (
    <>
      <span className="auth-icon"><KeyRound size={23} /></span>
      <span className="eyebrow">حساب هاون</span>
      <h2>بازیابی دسترسی به حسابت</h2>
      <p>
        ورود در هاون با کد یک‌بارمصرف انجام می‌شود، پس رمزی برای فراموش‌کردن وجود ندارد. شماره
        موبایلت را وارد کن تا کد تأیید بفرستیم و دوباره وارد حسابت شوی.
      </p>

      <OtpForm flow={flow} idPrefix={variant === 'page' ? 'recovery' : 'auth-modal-recovery'} />

      {flow.devCode && (
        <small className="auth-preview-code">
          حالت پیش‌نمایش: کد تأیید تو <b dir="ltr">{flow.devCode}</b> است (دریافت پیامک غیرفعال است).
        </small>
      )}
      <FormAlert>{flow.error}</FormAlert>

      <div className="auth-panel-links">
        <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => onModeChange?.('login')}>
          بازگشت به ورود
        </VibeButton>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* The modal itself.                                                   */
/* ------------------------------------------------------------------ */

const modeTitles: Record<AuthMode, string> = {
  login: 'ورود به حساب',
  signup: 'ثبت‌نام',
  forgot: 'بازیابی دسترسی',
};

interface AuthModalContextValue {
  openAuth: (mode?: AuthMode) => void;
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

export function useAuthModal(): AuthModalContextValue {
  const context = useContext(AuthModalContext);
  if (!context) {
    throw new Error('useAuthModal must be used inside AuthModalProvider.');
  }
  return context;
}

export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; mode: AuthMode }>({ open: false, mode: 'login' });

  const openAuth = useCallback((mode: AuthMode = 'login') => {
    setState({ open: true, mode });
  }, []);

  const close = useCallback(() => {
    setState((current) => ({ ...current, open: false }));
  }, []);

  const setMode = useCallback((mode: AuthMode) => {
    setState({ open: true, mode });
  }, []);

  useEffect(() => {
    if (!state.open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [state.open, close]);

  return (
    <AuthModalContext.Provider value={{ openAuth }}>
      {children}
      {state.open && (
        <div className="haven-modal-overlay" role="dialog" aria-modal="true" aria-label={modeTitles[state.mode]}>
          <button type="button" className="haven-modal-backdrop" aria-label="بستن پنجره" onClick={close} />
          <div className="haven-modal auth-modal-body">
            <div className="haven-modal-head">
              {state.mode === 'forgot' ? (
                <VibeButton variant="ghost" size="sm" className="text-link h-auto rounded-none px-0 hover:bg-transparent active:scale-100" type="button" onClick={() => setMode('login')}>
                  بازگشت به ورود
                </VibeButton>
              ) : (
                <div className="auth-modal-tabs" role="tablist" aria-label="نوع حساب">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.mode === 'login'}
                    className={state.mode === 'login' ? 'is-active' : ''}
                    onClick={() => setMode('login')}
                  >
                    ورود
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.mode === 'signup'}
                    className={state.mode === 'signup' ? 'is-active' : ''}
                    onClick={() => setMode('signup')}
                  >
                    ثبت‌نام
                  </button>
                </div>
              )}
              <VibeButton variant="ghost" size="icon" type="button" className="haven-modal-close" aria-label="بستن پنجره" onClick={close}>
                <X size={18} />
              </VibeButton>
            </div>
            <div className="haven-modal-scroll">
              {state.mode === 'login' && <OtpAuthPanel onModeChange={setMode} onDone={close} />}
              {state.mode === 'signup' && <EmailSignupPanel onModeChange={setMode} onDone={close} />}
              {state.mode === 'forgot' && <ForgotPasswordPanel onModeChange={setMode} onDone={close} />}
            </div>
          </div>
        </div>
      )}
    </AuthModalContext.Provider>
  );
}
