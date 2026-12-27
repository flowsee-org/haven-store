import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowLeft, Heart, Leaf, PackageCheck, Ruler, Sparkles } from '@/components/ui/hugeicons';

export const metadata: Metadata = {
  title: 'درباره هاون',
  description: 'درباره هاون؛ لباس‌های روزمره با حال‌وهوای تو و عکس‌های نزدیک پارچه.',
};

const values = [
  {
    icon: Heart,
    title: 'راحتی اول',
    text: 'پارچه‌های نرم و فرم‌های آزاد که از صبح تا شب همراهت می‌مانند.',
  },
  {
    icon: Ruler,
    title: 'تن‌خور واقعی',
    text: 'عکس‌های نزدیک و توضیح دقیق سایز، تا انتخابی مطمئن داشته باشی.',
  },
  {
    icon: Leaf,
    title: 'انتخاب آگاهانه',
    text: 'مدل‌های محدود و کاربردی؛ کمتر بخر، بیشتر بپوش.',
  },
];

export default function About() {
  return (
    <main id="main" className="section-shell about-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <span>درباره هاون</span>
      </nav>

      <section className="about-hero">
        <div className="about-copy">
          <span className="eyebrow"><Sparkles size={14} /> HELLO, HAVEN</span>
          <h1 className="font-rokh">به سبک خودت،<br />به راحتی هر روز.</h1>
          <p>
            هاون از یک ایده ساده شروع شد: لباس‌هایی که هم راحت باشند و هم حال‌وهوای خودت را داشته باشند.
            میان شلوارهای طرح‌دار، تیشرت‌های ساده و بلوزهای روزمره گشت بزن، عکس‌های نزدیک را ببین و
            ترکیب دلخواهت را پیدا کن.
          </p>
          <div className="about-actions">
            <Link href="/products" className="primary-button">
              دیدن مجموعه هاون
              <ArrowLeft size={16} />
            </Link>
            <Link href="/products?saved=1" className="ghost-button">علاقه‌مندی‌های من</Link>
          </div>

          <div className="about-stats">
            <div><strong>۸+</strong><span>مدل منتخب</span></div>
            <div><strong>۷ روز</strong><span>مهلت تعویض</span></div>
            <div><strong>۲۴ ساعت</strong><span>آماده ارسال</span></div>
          </div>
        </div>

        <div className="about-media">
          <Image src="/images/products/pink-edited.webp" alt="لباس‌های روزمره هاون" width={600} height={450} />
          <span className="about-media-note"><PackageCheck size={16} /> دوخت تمیز، پارچه دست‌چین</span>
        </div>
      </section>

      <section className="about-values" aria-labelledby="values-title">
        <div className="section-heading compact">
          <div>
            <span className="eyebrow">WHAT WE CARE ABOUT</span>
            <h2 id="values-title">سه چیزی که برایمان مهم است</h2>
          </div>
        </div>
        <div className="about-value-grid">
          {values.map(({ icon: Icon, title, text }) => (
            <article key={title} className="about-value-card">
              <span className="value-icon"><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="about-cta">
        <div>
          <span className="eyebrow" dir="ltr">READY TO FIND YOURS?</span>
          <h2>لباسی که با تو جور باشد</h2>
          <p>کالکشن روزمره هاون را ببین و انتخاب خودت را بساز.</p>
        </div>
        <Link href="/products" className="primary-button">
          گشت‌وگذار در فروشگاه
          <ArrowLeft size={16} />
        </Link>
      </section>
    </main>
  );
}
