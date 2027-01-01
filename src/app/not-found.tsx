import Link from 'next/link';
import { ArrowLeft, Search, UserRound } from '@/components/ui/hugeicons';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'صفحه یافت نشد',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main id="main" className="section-shell vk-cart-page">
      <nav className="vk-crumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span aria-hidden="true">/</span>
        <span>صفحه یافت نشد</span>
      </nav>

      <div className="vk-cart-empty">
        <span className="vk-cart-empty-icon" aria-hidden="true">
          <Search size={30} />
        </span>
        <h1>این صفحه پیدا نشد</h1>
        <p>
          ممکن است آدرس اشتباه باشد یا این صفحه از فروشگاه برداشته شده باشد. از فروشگاه شروع کن؛ اگر تازه
          سفارش داده‌ای، وضعیتش را در حساب کاربری ببین.
        </p>
        <div className="vk-cart-empty-actions">
          <Link className="vk-pill vk-pill--solid" href="/products">
            رفتن به فروشگاه <ArrowLeft size={16} aria-hidden="true" />
          </Link>
          <Link className="vk-pill vk-pill--glass" href="/account">
            <UserRound size={15} aria-hidden="true" /> سفارش‌های من
          </Link>
        </div>
      </div>
    </main>
  );
}
