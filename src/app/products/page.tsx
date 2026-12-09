import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BadgeCheck, Filter, Grid, List, RotateCcw, Search, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { Catalog } from '@/components/ui/retail-client';
import { getCatalogProducts, getCategories } from '@/lib/storefront';
import type { Metadata } from 'next';

export const revalidate = 300; // ISR: regenerate every 5 minutes

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  const get = (key: string) => (typeof params[key] === 'string' ? params[key] : '');
  const isSaved = get('saved') === '1';
  const category = get('category');
  const pattern = get('pattern');
  const query = get('q');

  const title = isSaved
    ? 'علاقه‌مندی‌های من'
    : query
      ? `نتایج جستجو برای ${query}`
      : category
        ? `مدل‌های ${category} زنانه`
        : pattern
          ? `مدل‌های طرح ${pattern}`
          : 'لباس زنانه، به سبک تو';

  const description = isSaved
    ? 'مدل‌هایی که با قلب ذخیره کرده‌ای، اینجا کنار هم هستند.'
    : category
      ? `مدل‌های ${category} زنانه هاون، با قیمت و موجودی به‌روز.`
      : pattern
        ? `مدل‌های ${pattern} هاون را ببین؛ برای ست‌کردن با لباس‌های روزمره‌ات.`
        : 'لباس روزمره زنانه، به سبک تو؛ شلوار راحت، تی‌شرت و بلوز با عکس‌های واقعی محصولات.';

  return {
    title,
    description,
    alternates: { canonical: '/products' },
  };
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const get = (key: string) => (typeof params[key] === 'string' ? params[key] : '');
  const catalogProducts = await getCatalogProducts();
  const categories = await getCategories();

  const isSaved = get('saved') === '1';
  const query = get('q');
  const category = get('category');
  const pattern = get('pattern');

  const activeCategory = categories.find((item) => item.slug === category || item.title === category);

  const heading = isSaved
    ? 'علاقه‌مندی‌های من'
    : query
      ? `نتایج جستجو برای «${query}»`
      : category
        ? `${activeCategory?.title ?? category} زنانه`
        : pattern
          ? `مدل‌های ${pattern}`
          : 'لباس زنانه، به سبک تو';

  const description = isSaved
    ? 'مدل‌هایی که ذخیره کرده‌ای، اینجا کنار هم هستند.'
    : query
      ? 'اگر چیزی پیدا نکردی، عبارت دیگری بنویس یا فیلترها را عوض کن.'
      : category
        ? `مدل‌های ${activeCategory?.title ?? category} برای روزهای معمولی‌ات؛ قیمت و موجودی به‌روز است.`
        : pattern
          ? `مدل‌های ${pattern} هاون؛ ساده برای ست‌کردن با لباس‌های روزمره‌ات.`
          : 'طرح‌ها و رنگ‌ها را ببین و انتخاب‌های دلخواهت را کنار هم بگذار.';

  return (
    <main id="main" className="section-shell catalog-page">
      <nav className="breadcrumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span>/</span>
        <Link href="/products">فروشگاه</Link>
        {category && (
          <>
            <span>/</span>
            <span>{activeCategory?.title ?? category}</span>
          </>
        )}
        {pattern && !category && (
          <>
            <span>/</span>
            <span>طرح {pattern}</span>
          </>
        )}
        {query && (
          <>
            <span>/</span>
            <span>نتایج جستجو</span>
          </>
        )}
        {isSaved && (
          <>
            <span>/</span>
            <span>علاقه‌مندی‌ها</span>
          </>
        )}
      </nav>

      <header className="page-intro catalog-hero">
        <div className="catalog-hero-copy">
          <span className="eyebrow">
            {isSaved ? <Sparkles size={14} /> : category ? <BadgeCheck size={14} /> : pattern ? <Sparkles size={14} /> : <Search size={14} />}
            {isSaved ? 'انتخاب‌های تو' : category ? `دسته‌بندی ${activeCategory?.title ?? category}` : pattern ? `طرح ${pattern}` : 'کالکشن روزمره'}
          </span>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        {activeCategory && activeCategory.image && (
          <div className="catalog-hero-image" aria-hidden="true">
            <Image src={activeCategory.image} alt="" fill sizes="100%" />
          </div>
        )}
      </header>

      {!isSaved && !query && (
        <div className="catalog-trust" aria-label="خدمات هاون">
          <div className="trust-item">
            <span className="trust-icon"><Truck size={18} /></span>
            <div>
              <strong>ارسال سریع</strong>
              <span>۲۴ ساعت کاری</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-icon"><RotateCcw size={18} /></span>
            <div>
              <strong>تعویض آسان</strong>
              <span>تا ۷ روز</span>
            </div>
          </div>
          <div className="trust-item">
            <span className="trust-icon"><ShieldCheck size={18} /></span>
            <div>
              <strong>خرید امن</strong>
              <span>پرداخت مطمئن</span>
            </div>
          </div>
        </div>
      )}

      <Catalog
        query={query}
        category={category}
        pattern={pattern}
        onlySaved={isSaved}
        catalogProducts={catalogProducts}
        categories={categories}
      />
    </main>
  );
}