import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';
import { HomeBanner } from '@/components/ui/home-banner';
import { HomeReveal } from '@/components/ui/home-reveal';
import { ProductCard } from '@/components/ui/store-shell';
import {
  categoryHref,
  categoryImage,
  getCatalogProducts,
  getCategories,
  patternHref,
  patternImage,
  storePatterns,
} from '@/lib/storefront';
import { formatToman } from '@/lib/iranian/currency';

export const revalidate = 60;

export const metadata: Metadata = {
  description: 'هاون؛ شلوار، تیشرت، بلوز و ست‌های روزمره. عکس نزدیک، جنس پارچه و سایزبندی هر مدل.',
};

export default async function HomePage() {
  const [products, categories] = await Promise.all([getCatalogProducts(), getCategories()]);

  const bannerSlides = products
    .filter((product) => product.image)
    .slice(0, 3)
    .map((product) => ({
      slug: product.slug,
      name: product.name,
      image: product.image,
      category: product.category,
    }));

  const collection = products.slice(0, 4);
  const moreProducts = products.slice(4, 10);
  const plaidProduct = products.find((product) => product.slug === 'black-plaid-pants') ||
    products.find((product) => product.badge === 'چهارخانه');

  // Each tile shows the photo of a real, active product from its own category.
  const categoryCards = categories
    .filter((category) => category.isActive)
    .map((category) => {
      const ownProduct = products.find(
        (product) =>
          product.image && (product.categorySlug === category.slug || product.category === category.title)
      );
      return {
        ...category,
        image: ownProduct?.image || category.image || categoryImage(category.slug, category.title),
        href: categoryHref(category.slug),
      };
    });

  const patternCards = storePatterns.map((pattern) => {
    const ownProduct = products.find((product) => product.image && product.badge === pattern);
    return {
      slug: `pattern-${pattern}`,
      title: pattern,
      caption: ownProduct?.name ?? null,
      image: ownProduct?.image || patternImage(pattern),
      href: patternHref(pattern),
    };
  });

  const plaidPrice = plaidProduct?.price ?? 0;

  return (
    <main id="main" className="home">
      <h1 className="sr-only">هاون، فروشگاه پوشاک روزمره</h1>
      {bannerSlides.length > 0 && <HomeBanner slides={bannerSlides} />}

      <section className="ds-section" aria-labelledby="category-title">
        <HomeReveal className="section-shell home-reveal-block">
          <div className="section-heading compact">
            <div><h2 id="category-title">دسته‌بندی‌ها</h2></div>
            <Link href="/products">همه محصولات <ArrowLeft size={15} aria-hidden="true" /></Link>
          </div>
          <div className="ds-circles">
            {categoryCards.map((category) => (
              <Link key={category.slug} href={category.href} className="ds-circle">
                <span className="ds-circle-img">
                  {category.image ? <Image src={category.image} alt="" fill sizes="104px" /> : null}
                </span>
                <span>{category.title}</span>
              </Link>
            ))}
          </div>
        </HomeReveal>
      </section>

      {collection.length > 0 && (
        <section className="ds-section home-collection" aria-labelledby="collection-title">
          <HomeReveal className="section-shell home-reveal-block">
            <div className="section-heading">
              <div><h2 id="collection-title">جدیدترین محصولات</h2><p>عکس نزدیک، جنس پارچه و سایزهای موجود هر مدل.</p></div>
              <Link href="/products">مشاهده همه <ArrowLeft size={15} aria-hidden="true" /></Link>
            </div>
            <div className="ds-grid">{collection.map((product) => <ProductCard key={product.slug} product={product} />)}</div>
          </HomeReveal>
        </section>
      )}

      <section className="home-edit section-shell" aria-labelledby="pattern-title">
        <div className="section-heading"><div><h2 id="pattern-title">بر اساس طرح</h2></div></div>
        <div className="home-edit-grid">
          {patternCards.filter((pattern) => pattern.image).map((pattern) => (
            <Link href={pattern.href} className="home-edit-tile" key={pattern.slug}>
              <Image src={pattern.image as string} alt="" fill sizes="(max-width: 700px) 50vw, 33vw" />
              <span>
                <small>{pattern.caption ?? 'طرح لباس'}</small>
                <strong>{pattern.title}</strong>
                <span>دیدن این طرح‌ها <ArrowLeft size={14} aria-hidden="true" /></span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {plaidProduct && (
        <HomeReveal as="section" className="section-shell promo-banner" delay={0.05}>
          <div className="promo-copy">
            <span className="home-kicker">پیشنهاد هاون</span>
            <h2>{plaidProduct.name}</h2>
            {plaidProduct.tag ? <p>{plaidProduct.tag}</p> : null}
            {plaidPrice > 0 ? <p>{formatToman(plaidPrice)}</p> : null}
            <Link href={`/products/${plaidProduct.slug}`} className="light-button">دیدن محصول <ArrowLeft size={16} aria-hidden="true" /></Link>
          </div>
          <div className="promo-image"><Image src={plaidProduct.image} alt={plaidProduct.name} width={600} height={500} /></div>
        </HomeReveal>
      )}

      {moreProducts.length > 0 && (
        <section className="ds-deal" aria-labelledby="more-title">
          <HomeReveal className="section-shell home-reveal-block">
            <div className="section-heading"><div><h2 id="more-title">محصولات بیشتر</h2></div><Link href="/products">دیدن همه <ArrowLeft size={15} aria-hidden="true" /></Link></div>
            <div className="ds-rail">{moreProducts.map((product) => <ProductCard key={product.slug} product={product} />)}</div>
          </HomeReveal>
        </section>
      )}

      <HomeReveal as="section" className="section-shell home-cta">
        <div><h2>هاون چه می‌فروشد؟</h2><p>شلوار، تیشرت، بلوز و ست‌های روزمره؛ برای هر مدل عکس نزدیک از پارچه، جنس و سایزهای موجود را می‌بینی.</p></div>
        <Link href="/about" className="ghost-button">درباره هاون <ArrowLeft size={16} aria-hidden="true" /></Link>
      </HomeReveal>
    </main>
  );
}
