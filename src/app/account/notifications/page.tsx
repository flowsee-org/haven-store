import type { Metadata } from 'next';
import { NotificationsView } from '@/components/vibe/notifications-view';

export const metadata: Metadata = {
  title: 'اعلان‌ها',
  description: 'اعلان‌های سفارش‌ها، کد رهگیری و موجود شدن سایزها در حساب هاون.',
  alternates: { canonical: '/account/notifications' },
  robots: { index: false, follow: false },
};

export default function NotificationsPage() {
  return <NotificationsView />;
}
