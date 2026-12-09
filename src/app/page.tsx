import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, BadgeCheck, RotateCcw, Sparkles, Truck } from 'lucide-react';
import { ProductCard } from '@/components/ui/store-shell';
import { getCatalogProducts, getCategories } from '@/lib/storefront';
import { toPersianDigits } from '@/lib/iranian/currency';

export const revalidate = 60; // ISR: regenerate every 60 seconds

export const metadata: Metadata = {
  description:
    'شلوارهای راحت، تی‌شرت و بلوز زنانه؛ مجموعه روزمره هاون با عکس‌های واقعی محصولات.',
};

const benefits = [
  { icon: Truck, title: 'ارسال سریع', text: '۲۴ ساعت کاری' },
  { icon: RotateCcw, title: 'تعویض آسان', text: 'تا ۷ روز' },
  { icon: BadgeCheck, title: 'پارچه دست‌چین', text: 'برای پوشیدن هر روز' },
];

/** Copy and imagery used only when the live category row has no description or image. */
const categoryFallbacks: Record<string, { description: string; image: string }> = {
  شلوار: { description: 'راحت و روزمره', image: '/images/products/pink-edited.webp' },
  تیشرت: { description: 'ساده و خنک', image: '/images/products/7557.webp' },
  بلوز: { description: 'سبک و آزاد', image: '/images/products/7561.webp' },
  چهارخانه: { description: 'طرح همیشگی', image: '/images/products/plaid-edited.webp' },
  راه‌راه: { description: 'خط‌های دوست‌داشتنی', image: '/images/products/yellow-edited.webp' },
};

export default async function HomePage() {
  const products = await getCatalogProducts();
  const categories = await getCategories();
  const priced = products.filter((product) => (product.price ?? 0) > 0);
  const featured = (priced.length >= 4 ? priced : products).slice(0, 4);
  const rest = products.filter((product) => !featured.some((item) => item.slug === product.slug)).slice(0, 4);

  // Keep the hero tied to a product that actually exists in the live catalog.
  const heroProduct =
    products.find((product) => product.slug === 'pink-stripe-pants') ??
    products.find((product) => product.image === '/images/products/pink-edited.webp') ??
    featured[0];
  const heroSideProduct =
    products.find((product) => product.slug !== heroProduct?.slug && product.image === '/images/products/yellow-edited.webp') ??
    products.find((product) => product.slug !== heroProduct?.slug);
  const plaidProduct = products.find((product) => product.badge === 'چهارخانه');
  const heroCategory =
    categories.find((category) => category.slug === 'شلوار' || category.title === 'شلوار') ?? categories[0];

  const categoryCards = categories.map((category) => {
    const productImage = products.find(
      (product) => product.categorySlug === category.slug || product.category === category.title
    )?.image;
    return {
      ...category,
      description:
        category.description ||
        (category.productCount > 0 ? `${toPersianDigits(category.productCount)} مدل` : null) ||
        categoryFallbacks[category.slug]?.description ||
        'از کالکشن هاون',
      image:
        category.image ||
        productImage ||
        categoryFallbacks[category.slug]?.image ||
        '/images/products/pink-edited.webp',
    };
  });

  return (
    <main id="main" className="home">
      <section className="section-shell hero">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={14} /> کالکشن روزمره هاون</span>
          <h1 className="font-rokh">حال خوب، از همین سادگی‌ها.</h1>
          <p>شلوارهای راحت، تیشرت‌های ساده و بلوزهای سبک؛ با راه‌راه‌ها و چهارخانه‌های دوست‌داشتنی.</p>
          <div className="hero-actions">
            <Link
              href={heroCategory ? `/products?category=${encodeURIComponent(heroCategory.slug)}` : '/products'}
              className="primary-button"
            >
              دیدن کالکشن {heroCategory?.title ?? 'هاون'}
              <ArrowLeft size={17} />
            </Link>
            <Link href="/products" className="ghost-button">همه محصولات</Link>
          </div>
          <ul className="hero-benefits">
            {benefits.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon size={17} />
                <span><strong>{title}</strong><small>{text}</small></span>
              </li>
            ))}
          </ul>
        </div>

        <div className="hero-media">
          <div className="hero-main-image">
            <Image
              src={heroProduct?.image || '/images/products/pink-edited.webp'}
              alt={heroProduct?.name ?? 'لباس روزمره هاون'}
              priority
              width={600}
              height={400}
            />
          </div>
          <div className="hero-small-image">
            <Image
              src={heroSideProduct?.image || '/images/products/yellow-edited.webp'}
              alt={heroSideProduct?.name ?? ''}
              width={300}
              height={400}
            />
          </div>
          {heroProduct && (
            <div className="hero-floating-card">
              <span>از کالکشن هاون</span>
              <strong>{heroProduct.name}</strong>
              <Link href={`/products/${heroProduct.slug}`} aria-label={`دیدن ${heroProduct.name}`}>دیدن محصول <ArrowLeft size={14} /></Link>
            </div>
          )}
          <span className="hero-sticker">نرم و روشن<br />مثل یک صبح آرام</span>
        </div>
      </section>

      <section className="section-shell category-section" aria-labelledby="category-title">
        <div className="section-heading compact">
          <div>
            <span className="eyebrow">خرید بر اساس سلیقه</span>
            <h2 id="category-title">دنبال چه چیزی می‌گردی؟</h2>
          </div>
          <Link href="/products">دیدن همه محصولات <ArrowLeft size={15} /></Link>
        </div>
        <div className="category-cards">
          {categoryCards.map((category) => (
            <Link key={category.slug} href={`/products?category=${encodeURIComponent(category.slug)}`} className="category-card">
              <Image src={category.image || '/images/products/pink-edited.webp'} alt="" fill sizes="100%" />
              <span className="category-card-overlay" />
              <span className="category-card-copy">
                <strong>{category.title}</strong>
                <small>{category.description}</small>
              </span>
              <span className="category-card-arrow"><ArrowLeft size={16} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-shell product-section">
        <div className="section-heading">
          <div>
            <span className="eyebrow">از کالکشن هاون</span>
            <h2>مدل‌های تازه کالکشن</h2>
            <p>مدل‌های فعلی هاون، با قیمت و موجودی به‌روز.</p>
          </div>
          <Link href="/products">دیدن همه محصولات <ArrowLeft size={15} /></Link>
        </div>
        <div className="product-grid">
          {featured.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      {plaidProduct && (
        <section className="section-shell promo-banner">
          <div className="promo-copy">
            <span className="eyebrow">طرح چهارخانه</span>
            <h2 className="font-rokh">چهارخانه، همیشه دوست‌داشتنی.</h2>
            <p>برای ست‌کردن با بالاپوش‌های ساده هاون؛ برای روزهای معمولی هم تازگی دارد.</p>
            <Link href="/products?pattern=چهارخانه" className="light-button">
              دیدن مدل‌های چهارخانه
              <ArrowLeft size={16} />
            </Link>
          </div>
          <div className="promo-image">
            <Image src={plaidProduct.image || '/images/products/plaid-edited.webp'} alt={plaidProduct.name} width={400} height={340} />
          </div>
        </section>
      )}

      {rest.length > 0 && (
        <section className="section-shell product-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">ادامه کالکشن</span>
              <h2>مدل‌های بیشتر هاون</h2>
              <p>بقیه مدل‌های فعلی کالکشن؛ راحت‌تر پیداشان کن.</p>
            </div>
            <Link href="/products">دیدن همه محصولات <ArrowLeft size={15} /></Link>
          </div>
          <div className="product-grid">
            {rest.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </section>
      )}

      <section className="section-shell home-cta">
        <div>
          <span className="eyebrow">هر روز با هاون</span>
          <h2>لباس‌های روزمره، با حال‌وهوای تو</h2>
          <p>از رنگ‌های آرام تا طرح‌های پرانرژی؛ انتخاب کن، کنار هم بچین و سبک خودت را بساز.</p>
        </div>
        <Link href="/products" className="primary-button">
          گشت‌وگذار در فروشگاه
          <ArrowLeft size={16} />
        </Link>
      </section>
    </main>
  );
}
