import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BadgeCheck, Filter, Grid, List, Search, Sparkles } from 'lucide-react';
import { Catalog } from '@/components/ui/retail-client';
import { categoryHref, getCatalogProducts, getCategories, patternHref, storePatterns } from '@/lib/storefront';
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
  const categoryProducts = category
    ? catalogProducts.filter((item) => item.categorySlug === category || item.category === (activeCategory?.title ?? category))
    : catalogProducts;
  const heroImage =
    activeCategory?.image ??
    (!isSaved && !query && !pattern ? categoryProducts[0]?.image : null) ??
    null;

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
        ? `مدل‌های ${activeCategory?.title ?? category} هاون با قیمت و موجودی به‌روز.`
        : pattern
          ? `مدل‌های ${pattern} هاون؛ ساده برای ست‌کردن با لباس‌های روزمره‌ات.`
          : 'دسته‌بندی یا طرح مورد نظرت را انتخاب کن.';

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

      <header className={`page-intro catalog-hero${heroImage ? '' : ' catalog-hero--solo'}`}>
        <div className="catalog-hero-copy">
          <span className="eyebrow">
            {isSaved ? <Sparkles size={14} /> : category ? <BadgeCheck size={14} /> : pattern ? <Sparkles size={14} /> : <Search size={14} />}
            {isSaved ? 'انتخاب‌های تو' : category ? `دسته‌بندی ${activeCategory?.title ?? category}` : pattern ? `طرح ${pattern}` : 'فروشگاه هاون'}
          </span>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        {heroImage && (
          <div className="catalog-hero-image" aria-hidden="true">
            <Image src={heroImage} alt="" fill sizes="320px" />
          </div>
        )}
      </header>

      {(!isSaved && !query && (
        <div className="ds-chips" aria-label="دسته‌بندی‌ها">
          <Link href="/products" aria-current={category || pattern ? undefined : 'true'}>همه</Link>
          {categories.map((item) => (
            <Link
              key={item.slug}
              href={categoryHref(item.slug)}
              aria-current={category === item.slug || category === item.title ? 'true' : undefined}
            >
              {item.title}
            </Link>
          ))}
          {storePatterns.map((item) => (
            <Link
              key={item}
              href={patternHref(item)}
              aria-current={pattern === item ? 'true' : undefined}
              className="ds-chips-pattern"
            >
              {item}
            </Link>
          ))}
        </div>
      ))}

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