import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';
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
          <span className="eyebrow">صفحه پیدا نشد</span>
          <h1>صفحه مورد نظر وجود ندارد</h1>
          <p>اشتباه در آدرس یا حذف شدن صفحه ممکن است دلیل این موضوع باشد.</p>
        </div>
      </div>

      <div className="empty-state">
        <div className="empty-icon"><Search size={26} /></div>
        <h2>صفحه یافت نشد</h2>
        <p>صفحه‌ای که دنبالش هستی موجود نیست. می‌توانی به صفحه اصلی بربری یا از جستجو استفاده کنی.</p>
        <Link href="/products" className="primary-button">
          رفتن به فروشگاه
          <ArrowLeft size={16} />
        </Link>
      </div>
    </main>
  );
}