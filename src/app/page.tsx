import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, CreditCard, Headset, RotateCcw, Truck } from '@/components/ui/hugeicons';
import { VibeHero } from '@/components/vibe/home-hero';
import { Magnetic, Reveal } from '@/components/vibe/primitives';
import { VibeProductCard } from '@/components/vibe/product-card';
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
  { icon: CreditCard, title: 'پرداخت کارت‌به‌کارت', text: 'پرداخت مستقیم به کارت مقصد' },
  { icon: RotateCcw, title: 'تعویض آسان', text: 'تا ۷ روز بعد از تحویل' },
  { icon: Headset, title: 'پشتیبانی هاون', text: 'پاسخ از طریق ایمیل' },
];

const aboutFigures = [
  { value: '۸+', label: 'مدل منتخب' },
  { value: '۷ روز', label: 'مهلت تعویض' },
  { value: '۲۴ ساعت', label: 'آماده ارسال' },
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
    <main id="main" className="vk-home">
      <h1 className="sr-only">هاون، فروشگاه پوشاک روزمره</h1>
      <div className="section-shell">
        <VibeHero slides={bannerSlides} />
      </div>

      <section className="vk-promises section-shell" aria-label="خدمات هاون">
        <Reveal>
          <ul className="vk-promises-row">
            {promises.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <span className="vk-promise-icon">
                  <Icon size={19} aria-hidden="true" />
                </span>
                <span className="vk-promise-copy">
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <section className="vk-section" aria-labelledby="category-title">
        <div className="section-shell">
          <Reveal>
            <header className="vk-section-head">
              <div>
                <span className="vk-kicker">دسته‌بندی‌ها</span>
                <h2 id="category-title">از کجا شروع می‌کنی؟</h2>
              </div>
              <Link href="/products" className="vk-more">
                همه محصولات <ArrowLeft size={15} aria-hidden="true" />
              </Link>
            </header>

            <div className="vk-cats">
              {categoryCards.map((category) => (
                <Link key={category.slug} href={category.href} className="vk-cat">
                  {category.image ? (
                    <Image src={category.image} alt="" fill sizes="(max-width: 700px) 50vw, 25vw" />
                  ) : null}
                  <span className="vk-cat-go" aria-hidden="true">
                    <ArrowLeft size={16} />
                  </span>
                  <span className="vk-cat-copy">
                    <strong>{category.title}</strong>
                    {category.description ? <small>{category.description}</small> : null}
                  </span>
                </Link>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {collection.length > 0 ? (
        <section className="vk-section" aria-labelledby="collection-title">
          <div className="section-shell">
            <Reveal>
              <header className="vk-section-head">
                <div>
                  <span className="vk-kicker">تازه رسیده</span>
                  <h2 id="collection-title">جدیدترین‌های هاون</h2>
                </div>
                <Link href="/products" className="vk-more">
                  دیدن همه <ArrowLeft size={15} aria-hidden="true" />
                </Link>
              </header>
            </Reveal>

            <div className="vk-grid">
              {collection.map((product, index) => (
                <Reveal key={product.slug} delay={index * 70}>
                  <VibeProductCard product={product} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {setProduct && setProduct.image ? (
        <section className="vk-set" aria-labelledby="set-title">
          <div className="section-shell">
            <Reveal>
              <div className="vk-set-inner">
                <Link
                  href={`/products/${setProduct.slug}`}
                  className="vk-set-media"
                  aria-label={`مشاهده ${setProduct.name}`}
                >
                  <Image
                    src={setProduct.image}
                    alt={setProduct.name}
                    fill
                    sizes="(max-width: 900px) 100vw, 52vw"
                  />
                </Link>

                <div className="vk-set-copy">
                  <span className="vk-kicker vk-kicker--light">ست آماده</span>
                  <h2 id="set-title">یک ست، یک استایل کامل</h2>
                  <p>
                    تکه‌های هماهنگ هاون؛ همان ترکیبی که در عکس می‌بینی، با هم و آماده‌ی پوشیدن.
                  </p>
                  {setProduct.tag ? <p className="vk-set-note">{setProduct.tag}</p> : null}
                  <div className="vk-set-price">
                    {setProduct.price ? <strong>{formatToman(setProduct.price)}</strong> : null}
                    {setProduct.oldPrice ? <del>{formatToman(setProduct.oldPrice)}</del> : null}
                  </div>
                  <Magnetic>
                    <Link
                      href={`/products/${setProduct.slug}`}
                      className="vk-pill vk-pill--light vk-set-cta"
                    >
                      دیدن ست <ArrowLeft size={16} aria-hidden="true" />
                    </Link>
                  </Magnetic>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      ) : null}

      <section className="vk-section" aria-labelledby="pattern-title">
        <div className="section-shell">
          <Reveal>
            <header className="vk-section-head">
              <div>
                <span className="vk-kicker">انتخاب طرح</span>
                <h2 id="pattern-title">بر اساس طرح بگرد</h2>
              </div>
            </header>

            <div className="vk-patterns">
              {patternCards
                .filter((pattern) => pattern.image)
                .map((pattern) => (
                  <Link key={pattern.slug} href={pattern.href} className="vk-pattern">
                    <Image
                      src={pattern.image as string}
                      alt=""
                      fill
                      sizes="(max-width: 700px) 34vw, 32vw"
                    />
                    <span className="vk-pattern-copy">
                      <strong>{pattern.title}</strong>
                      <span>
                        دیدن این طرح‌ها <ArrowLeft size={13} aria-hidden="true" />
                      </span>
                    </span>
                  </Link>
                ))}
            </div>
          </Reveal>
        </div>
      </section>

      {moreProducts.length > 0 ? (
        <section className="vk-section" aria-labelledby="more-title">
          <div className="section-shell">
            <Reveal>
              <header className="vk-section-head">
                <div>
                  <span className="vk-kicker">ادامه کالکشن</span>
                  <h2 id="more-title">این‌ها را هم ببین</h2>
                </div>
                <Link href="/products" className="vk-more">
                  دیدن همه <ArrowLeft size={15} aria-hidden="true" />
                </Link>
              </header>
            </Reveal>

            <Reveal delay={80}>
              <div className="vk-rail">
                {moreProducts.map((product) => (
                  <VibeProductCard key={product.slug} product={product} />
                ))}
              </div>
            </Reveal>
          </div>
        </section>
      ) : null}

      <div className="section-shell">
        <Reveal>
          <section className="vk-about" aria-labelledby="about-title">
            <div>
              <span className="vk-kicker">هاون</span>
              <h2 id="about-title">لباس روزمره، به سبک خودت</h2>
              <p>
                هاون با چند مدل محدود شروع شد: شلوارهای راحتی، تیشرت‌های ساده و بلوزهایی که با هر روزت جور باشند.
                هر مدل را با عکس نزدیک، جنس پارچه و سایزهای موجودش می‌بینی تا انتخاب مطمئن باشد.
              </p>
              <div className="vk-about-actions">
                <Magnetic>
                  <Link href="/about" className="vk-pill vk-pill--solid">
                    درباره هاون <ArrowLeft size={16} aria-hidden="true" />
                  </Link>
                </Magnetic>
                <Link href="/products" className="vk-pill vk-pill--glass">
                  گشت‌وگذار در فروشگاه
                </Link>
              </div>
            </div>

            <ul className="vk-about-figures" aria-label="هاون در یک نگاه">
              {aboutFigures.map((item) => (
                <li key={item.label}>
                  <strong>{item.value}</strong>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </section>
        </Reveal>
      </div>
    </main>
  );
}
