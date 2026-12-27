'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from '@/components/ui/hugeicons';
import { Spinner } from '@/components/admin/admin-primitives';
import { Input } from '@/components/ui/input';
import { Button as VibeButton } from '@/components/ui/button';

export function AdminLogin({
  onSubmit,
  loading,
  error,
}: {
  onSubmit: (username: string, password: string) => void | Promise<void>;
  loading: boolean;
  error: string;
}) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (loading) return;
    void onSubmit(username.trim(), password);
  };

  return (
    <main className="admin-gate">
      <form className="admin-gate-card admin-login-card" onSubmit={handleSubmit}>
        <span className="admin-brand-icon" aria-hidden="true">
          <LockKeyhole size={23} />
        </span>
        <span className="mini-label">فروشگاه هاون</span>
        <h1>ورود امن به داشبورد</h1>
        <p>برای مدیریت سفارش‌ها، محصولات و مشتریان وارد حساب مدیر شوید.</p>

        <label htmlFor="admin-username">نام کاربری</label>
        <Input
          id="admin-username"
          dir="ltr"
          type="text"
          autoComplete="username"
          autoFocus
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="نام کاربری مدیر"
          disabled={loading}
        />

        <label htmlFor="admin-password">رمز عبور</label>
        <div className="admin-password-field">
          <Input
            id="admin-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="رمز عبور"
            disabled={loading}
          />
          <VibeButton
            variant="ghost"
            size="icon"
            className="admin-password-toggle"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'}
            tabIndex={-1}
          >
            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
          </VibeButton>
        </div>

        <VibeButton className="primary-button admin-login-button" type="submit" disabled={loading} aria-busy={loading}>
          {loading ? <Spinner size={17} /> : null}
          {loading ? 'در حال ورود…' : 'ورود به پنل مدیریت'}
          {!loading && <ArrowLeft size={16} aria-hidden="true" />}
        </VibeButton>

        <div className="admin-gate-error" role="alert" aria-live="polite" hidden={!error}>
          {error || ' '}
        </div>

        <div className="admin-login-security">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>ورودت امن انجام می‌شود و نشست مدیریت فقط روی همین دستگاه نگه داشته می‌شود.</span>
        </div>

        <small>دسترسی این صفحه فقط برای مدیران فروشگاه است و در فهرست موتورهای جستجو قرار نمی‌گیرد.</small>
        <Link href="/">بازگشت به فروشگاه</Link>
      </form>
    </main>
  );
}
