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
        ? `محصولات ${category}`
        : pattern
          ? `محصولات ${pattern}`
          : 'لباس زنانه، به سبک تو';

  const description = isSaved
    ? 'انتخاب‌های دلخواهت را در علاقه‌مندی‌های هاون نگه دار و همیشه کنار هم بگذار.'
    : category
      ? `شلوارها، تیشرت‌ها و بلوزهای ${category} زنانه به سبک روزمره هاون.`
      : pattern
        ? `مدل‌های ${pattern} دلخواهت را در هاون ببین و کالکشن را گشت بزن.`
        : 'لباس زنانه، به سبک تو؛ شلوار راحتی، تیشرت و بلوز روزمره با عکس‌های واقعی محصولات.';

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

  const heading = isSaved
    ? 'علاقه‌مندی‌های من'
    : query
      ? `نتایج جستجو برای «${query}»`
      : category
        ? `${(categories.find((item) => item.slug === category || item.title === category)?.title ?? category)} زنانه`
        : pattern
          ? `مدل‌های ${pattern}`
          : 'لباس زنانه، به سبک تو';

  const description = isSaved
    ? 'انتخاب‌هایی که ذخیره کرده‌ای، همه در یک جا.'
    : query
      ? 'نتیجه‌های جستجو را ببین و فیلترها را دقیق‌تر کن.'
      : category
        ? `تمام مدل‌های ${category} که برای روزمره‌ات انتخاب کردیم.`
        : pattern
          ? `طرح ${pattern}، همیشه خوش‌گل و دوستانه.`
          : 'طرح‌ها و رنگ‌ها را ببین و انتخاب‌های دلخواهت را کنار هم بگذار.';

  const activeCategory = categories.find((item) => item.slug === category || item.title === category);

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
            <span>جستجو</span>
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
            {isSaved ? 'انتخاب‌های تو' : category ? `دسته‌بندی ${category}` : pattern ? `طرح ${pattern}` : 'کالکشن روزمره'}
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