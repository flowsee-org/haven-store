import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowLeft, CreditCard, Heart, Leaf, PackageCheck, RotateCcw, Ruler, Sparkles, Truck } from '@/components/ui/hugeicons';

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
    <main id="main" className="section-shell vk-about-page">
      <nav className="vk-crumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span aria-hidden="true">/</span>
        <span>درباره هاون</span>
      </nav>

      <section className="vk-about-hero" aria-labelledby="about-title">
        <div className="vk-about-copy">
          <span className="vk-kicker" dir="ltr"><Sparkles size={14} aria-hidden="true" /> HELLO, HAVEN</span>
          <h1 id="about-title">به سبک خودت،<br />به راحتی هر روز.</h1>
          <p>
            هاون از یک ایده ساده شروع شد: لباس‌هایی که هم راحت باشند و هم حال‌وهوای خودت را داشته باشند.
            میان شلوارهای طرح‌دار، تیشرت‌های ساده و بلوزهای روزمره گشت بزن، عکس‌های نزدیک را ببین و
            ترکیب دلخواهت را پیدا کن.
          </p>
          <div className="vk-about-actions">
            <Link href="/products" className="vk-pill vk-pill--solid">
              دیدن مجموعه هاون
              <ArrowLeft size={16} aria-hidden="true" />
            </Link>
            <Link href="/products?saved=1" className="vk-pill vk-pill--glass">علاقه‌مندی‌های من</Link>
          </div>

          <ul className="vk-about-stats" aria-label="هاون در یک نگاه">
            <li><strong>۸+</strong><span>مدل منتخب</span></li>
            <li><strong>۷ روز</strong><span>مهلت تعویض</span></li>
            <li><strong>۲۴ ساعت</strong><span>آماده ارسال</span></li>
          </ul>
        </div>

        <figure className="vk-about-media">
          <Image src="/images/products/pink-edited.webp" alt="لباس‌های روزمره هاون" width={940} height={1674} />
          <figcaption className="vk-about-media-note"><PackageCheck size={16} aria-hidden="true" /> دوخت تمیز، پارچه دست‌چین</figcaption>
        </figure>
      </section>

      <section className="vk-about-values" aria-labelledby="values-title">
        <div className="vk-section-head">
          <div>
            <span className="vk-kicker" dir="ltr">WHAT WE CARE ABOUT</span>
            <h2 id="values-title">سه چیزی که برایمان مهم است</h2>
          </div>
        </div>
        <div className="vk-about-values-grid">
          {values.map(({ icon: Icon, title, text }) => (
            <article key={title} className="vk-about-value-card">
              <span className="vk-about-value-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="vk-about-shipping" id="shipping" aria-labelledby="shipping-title">
        <div className="vk-section-head">
          <div>
            <span className="vk-kicker" dir="ltr">SHIPPING & RETURNS</span>
            <h2 id="shipping-title">ارسال، پرداخت و تعویض</h2>
          </div>
        </div>
        <dl className="vk-about-policy">
          <div>
            <dt><Truck size={17} aria-hidden="true" /> ارسال</dt>
            <dd>سفارش‌ها در ۲۴ ساعت کاری آماده و ارسال می‌شوند؛ بازهٔ تحویل را هنگام ثبت سفارش انتخاب می‌کنی.</dd>
          </div>
          <div>
            <dt><CreditCard size={17} aria-hidden="true" /> پرداخت</dt>
            <dd>پرداخت کارت‌به‌کارت است: شماره کارت مقصد و مهلت پرداخت بعد از ثبت سفارش نشان داده می‌شود و عکس فیش را همان‌جا بارگذاری می‌کنی.</dd>
          </div>
          <div>
            <dt><RotateCcw size={17} aria-hidden="true" /> تعویض و مرجوعی</dt>
            <dd>تا ۷ روز بعد از تحویل، اگر لباس استفاده نشده باشد، سایز را تعویض می‌کنیم. کافی است شمارهٔ سفارش را با ایمیل پشتیبانی بفرستی.</dd>
          </div>
        </dl>
      </section>

      <section className="vk-about-cta" aria-labelledby="about-cta-title">
        <div>
          <span className="vk-kicker vk-kicker--light" dir="ltr">READY TO FIND YOURS?</span>
          <h2 id="about-cta-title">لباسی که با تو جور باشد</h2>
          <p>کالکشن روزمره هاون را ببین و انتخاب خودت را بساز.</p>
        </div>
        <Link href="/products" className="vk-pill vk-pill--light">
          گشت‌وگذار در فروشگاه
          <ArrowLeft size={16} aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
