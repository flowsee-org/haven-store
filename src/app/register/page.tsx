import type { Metadata } from 'next';
import { EmailSignupForm } from '@/components/ui/email-signup-client';

export const metadata: Metadata = {
  title: 'ثبت‌نام با ایمیل',
  description: 'ساخت حساب هاون با ایمیل و رمز عبور.',
  alternates: { canonical: '/signup' },
  robots: { index: false, follow: true },
};

/** Alias of /signup so the familiar /register address also works. */
export default function RegisterPage() {
  return <EmailSignupForm />;
}
