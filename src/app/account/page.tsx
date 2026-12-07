import type { Metadata } from 'next';
import { AccountView } from '@/components/ui/auth-client';

export const metadata: Metadata = {
  title: 'حساب من',
  description: 'نمایه، سفارش‌ها، آدرس‌ها و علاقه‌مندی‌های تو در هاون.',
  alternates: { canonical: '/account' },
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountView />;
}
