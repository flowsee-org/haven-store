import type { Metadata } from 'next';
import { EmailSignupForm } from '@/components/ui/email-signup-client';

export const metadata: Metadata = {
  title: 'ثبت‌نام',
  description: 'ساخت حساب هاون؛ با شماره موبایل و کد تأیید.',
  alternates: { canonical: '/signup' },
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return <EmailSignupForm />;
}
