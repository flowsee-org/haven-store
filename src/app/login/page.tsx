import type { Metadata } from 'next';
import { LoginForm } from '@/components/ui/auth-client';

export const metadata: Metadata = {
  title: 'ورود به حساب',
  description: 'ورود بدون رمز عبور به حساب کاربری هاون با کد تأیید یکبارمصرف.',
  alternates: { canonical: '/login' },
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginForm />;
}
