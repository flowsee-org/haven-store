import type { Metadata } from 'next';
import { EmailSignupForm } from '@/components/ui/email-signup-client';

export const metadata: Metadata = {
  title: 'ثبت‌نام با ایمیل',
  description: 'ساخت حساب هاون با ایمیل و رمز عبور.',
  alternates: { canonical: '/signup' },
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return <EmailSignupForm />;
}
