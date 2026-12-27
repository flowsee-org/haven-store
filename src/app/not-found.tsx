import Link from 'next/link';
import { ArrowLeft, Search } from '@/components/ui/hugeicons';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'صفحه یافت نشد | هاون',
};

export default function NotFound() {
  return (
    <main id="main" className="section-shell">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <span>صفحه یافت نشد</span>
      </nav>

      <div className="page-intro">
        <div>
          <span className="eyebrow">مسیر اشتباه</span>
          <h1>این صفحه پیدا نشد</h1>
          <p>ممکن است آدرس اشتباه باشد یا صفحه حذف شده باشد.</p>
        </div>
      </div>

      <div className="empty-state">
        <div className="empty-icon"><Search size={26} /></div>
        <h2>جای دیگری را امتحان کن</h2>
        <p>صفحه‌ای که دنبالش بودی اینجا نیست. می‌توانی از فروشگاه شروع کنی یا به صفحه اصلی برگردی.</p>
        <Link href="/products" className="primary-button">
          رفتن به فروشگاه
          <ArrowLeft size={16} />
        </Link>
      </div>
    </main>
  );
}