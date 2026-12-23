import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, CreditCard, Headset, RotateCcw, Truck } from 'lucide-react';
import { HomeBanner } from '@/components/ui/home-banner';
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

/** What Haven promises on every order — shown under the hero to build trust. */
const promises = [
  { icon: Truck, title: 'ارسال سریع', text: 'آماده ارسال در ۲۴ ساعت کاری' },
  { icon: CreditCard, title: 'پرداخت کارت‌به‌کارت', text: 'بدون درگاه، امن و ساده' },
  { icon: RotateCcw, title: 'تعویض آسان', text: 'تا ۷ روز بعد از تحویل' },
  { icon: Headset, title: 'پشتیبانی هاون', text: 'پاسخ از طریق ایمیل' },
];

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
  const moreProducts = products.slice(4, 12);
  const setProduct =
    products.find((product) => product.categorySlug === 'sets') ||
    products.find((product) => product.slug === 'cream-yellow-set');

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
      image: ownProduct?.image || patternImage(pattern),
      href: patternHref(pattern),
    };
  });

  return (
    <main id="main" className="home">
      <h1 className="sr-only">هاون، فروشگاه پوشاک روزمره</h1>
      {bannerSlides.length > 0 && <HomeBanner slides={bannerSlides} />}

      <section className="hv-promises" aria-label="خدمات هاون">
        <ul className="section-shell hv-promises-row">
          {promises.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <span className="hv-promise-icon"><Icon size={19} aria-hidden="true" /></span>
              <span className="hv-promise-copy">
                <strong>{title}</strong>
                <small>{text}</small>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="hv-section" aria-labelledby="category-title">
        <div className="section-shell">
          <header className="hv-section-head">
            <div>
              <span className="hv-kicker">دسته‌بندی‌ها</span>
              <h2 id="category-title">از کجا شروع می‌کنی؟</h2>
            </div>
            <Link href="/products" className="hv-more">
              همه محصولات <ArrowLeft size={15} aria-hidden="true" />
            </Link>
          </header>
          <div className="hv-cats">
            {categoryCards.map((category) => (
              <Link key={category.slug} href={category.href} className="hv-cat">
                {category.image ? (
                  <Image src={category.image} alt="" fill sizes="(max-width: 700px) 50vw, 25vw" />
                ) : null}
                <span className="hv-cat-copy">
                  <strong>{category.title}</strong>
                  {category.description ? <small>{category.description}</small> : null}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {collection.length > 0 && (
        <section className="hv-section" aria-labelledby="collection-title">
          <div className="section-shell">
            <header className="hv-section-head">
              <div>
                <span className="hv-kicker">تازه رسیده</span>
                <h2 id="collection-title">جدیدترین‌های هاون</h2>
              </div>
              <Link href="/products" className="hv-more">
                دیدن همه <ArrowLeft size={15} aria-hidden="true" />
              </Link>
            </header>
            <div className="hv-grid">
              {collection.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {setProduct && setProduct.image && (
        <section className="hv-set" aria-labelledby="set-title">
          <div className="section-shell">
            <div className="hv-set-inner">
              <Link href={`/products/${setProduct.slug}`} className="hv-set-media" aria-label={`مشاهده ${setProduct.name}`}>
                <Image
                  src={setProduct.image}
                  alt={setProduct.name}
                  fill
                  sizes="(max-width: 700px) 100vw, 48vw"
                />
              </Link>
              <div className="hv-set-copy">
                <span className="hv-kicker hv-kicker--light">ست آماده</span>
                <h2 id="set-title">یک ست، یک استایل کامل</h2>
                <p>
                  تکه‌های هماهنگ هاون؛ همان ترکیبی که در عکس می‌بینی، با هم و آماده‌ی پوشیدن.
                </p>
                {setProduct.tag ? <p className="hv-set-note">{setProduct.tag}</p> : null}
                <div className="hv-set-price">
                  {setProduct.price ? <strong>{formatToman(setProduct.price)}</strong> : null}
                  {setProduct.oldPrice ? <del>{formatToman(setProduct.oldPrice)}</del> : null}
                </div>
                <Link href={`/products/${setProduct.slug}`} className="hv-set-cta">
                  دیدن ست <ArrowLeft size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="hv-section" aria-labelledby="pattern-title">
        <div className="section-shell">
          <header className="hv-section-head">
            <div>
              <span className="hv-kicker">انتخاب طرح</span>
              <h2 id="pattern-title">بر اساس طرح بگرد</h2>
            </div>
          </header>
          <div className="hv-patterns">
            {patternCards
              .filter((pattern) => pattern.image)
              .map((pattern) => (
                <Link key={pattern.slug} href={pattern.href} className="hv-pattern">
                  <Image src={pattern.image as string} alt="" fill sizes="(max-width: 700px) 34vw, 30vw" />
                  <span className="hv-pattern-copy">
                    <strong>{pattern.title}</strong>
                    <span>دیدن این طرح‌ها <ArrowLeft size={13} aria-hidden="true" /></span>
                  </span>
                </Link>
              ))}
          </div>
        </div>
      </section>

      {moreProducts.length > 0 && (
        <section className="hv-section" aria-labelledby="more-title">
          <div className="section-shell">
            <header className="hv-section-head">
              <div>
                <span className="hv-kicker">ادامه کالکشن</span>
                <h2 id="more-title">این‌ها را هم ببین</h2>
              </div>
              <Link href="/products" className="hv-more">
                دیدن همه <ArrowLeft size={15} aria-hidden="true" />
              </Link>
            </header>
            <div className="hv-rail">
              {moreProducts.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section-shell hv-about" aria-labelledby="about-title">
        <span className="hv-kicker">هاون</span>
        <h2 id="about-title">لباس روزمره، به سبک خودت</h2>
        <p>
          هاون با چند مدل محدود شروع شد: شلوارهای راحتی، تیشرت‌های ساده و بلوزهایی که با هر روزت جور باشند.
          هر مدل را با عکس نزدیک، جنس پارچه و سایزهای موجودش می‌بینی تا انتخاب مطمئن باشد.
        </p>
        <Link href="/about" className="ghost-button">
          درباره هاون <ArrowLeft size={16} aria-hidden="true" />
        </Link>
      </section>
    </main>
  );
}
