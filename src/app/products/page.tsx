import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { BadgeCheck, Search, Sparkles } from '@/components/ui/hugeicons';
import { VibeCatalog } from '@/components/vibe/catalog';
import { getCatalogProducts, getCategories } from '@/lib/storefront';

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
  const size = get('size');
  const sort = get('sort');
  const minPrice = get('minPrice');
  const maxPrice = get('maxPrice');

  const activeCategory = categories.find((item) => item.slug === category || item.title === category);
  const categoryProducts = category
    ? catalogProducts.filter(
        (item) =>
          item.categorySlug === category || item.category === (activeCategory?.title ?? category),
      )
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
    <main id="main" className="section-shell vk-catalog-page">
      <nav className="vk-crumb" aria-label="مسیر صفحه">
        <Link href="/">هاون</Link>
        <span aria-hidden="true">/</span>
        <Link href="/products">فروشگاه</Link>
        {category ? (
          <>
            <span aria-hidden="true">/</span>
            <span>{activeCategory?.title ?? category}</span>
          </>
        ) : null}
        {pattern && !category ? (
          <>
            <span aria-hidden="true">/</span>
            <span>طرح {pattern}</span>
          </>
        ) : null}
        {query ? (
          <>
            <span aria-hidden="true">/</span>
            <span>نتایج جستجو</span>
          </>
        ) : null}
        {isSaved ? (
          <>
            <span aria-hidden="true">/</span>
            <span>علاقه‌مندی‌ها</span>
          </>
        ) : null}
      </nav>

      <header className={`vk-cat-hero${heroImage ? '' : ' vk-cat-hero--solo'}`}>
        <div className="vk-cat-hero-copy">
          <span className="vk-cat-hero-kicker">
            {isSaved ? (
              <Sparkles size={14} aria-hidden="true" />
            ) : category ? (
              <BadgeCheck size={14} aria-hidden="true" />
            ) : pattern ? (
              <Sparkles size={14} aria-hidden="true" />
            ) : (
              <Search size={14} aria-hidden="true" />
            )}
            {isSaved
              ? 'انتخاب‌های تو'
              : category
                ? `دسته‌بندی ${activeCategory?.title ?? category}`
                : pattern
                  ? `طرح ${pattern}`
                  : 'فروشگاه هاون'}
          </span>
          <h1>{heading}</h1>
          <p>{description}</p>
        </div>
        {heroImage ? (
          <div className="vk-cat-hero-art" aria-hidden="true">
            <Image src={heroImage} alt="" fill sizes="(max-width: 700px) 96px, 180px" />
          </div>
        ) : null}
      </header>

      <VibeCatalog
        initialQuery={query}
        initialCategory={category}
        initialPattern={pattern}
        initialSize={size}
        initialSort={sort}
        initialMinPrice={minPrice}
        initialMaxPrice={maxPrice}
        onlySaved={isSaved}
        catalogProducts={catalogProducts}
        categories={categories}
      />
    </main>
  );
}
