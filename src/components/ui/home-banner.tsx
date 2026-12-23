import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';

export type BannerSlide = {
  slug: string;
  name: string;
  image: string;
  category?: string;
};

/**
 * Haven's homepage hero: a warm editorial panel with the season's copy on one
 * side and two real product photos on the other. Every photo links to the
 * product it shows, so the banner is also a shopping surface.
 */
export function HomeBanner({ slides }: { slides: BannerSlide[] }) {
  const [featured, secondary] = slides;
  if (!featured) return null;

  return (
    <section className="hv-hero" aria-label="کالکشن روزمره هاون">
      <div className="hv-hero-copy">
        <span className="hv-hero-eyebrow"><i aria-hidden="true" /> کالکشن روزمره هاون</span>
        <h2>
          راحتی،
          <br />
          <em>به سبک خودت</em>
        </h2>
        <p>
          شلوارهای نرم، بلوزهای آزاد و ست‌های آماده؛ برای خانه، مهمانی و هر روزی که خودت می‌سازی.
        </p>
        <div className="hv-hero-actions">
          <Link href="/products" className="hv-hero-cta">
            خرید کالکشن
            <ArrowLeft size={17} aria-hidden="true" />
          </Link>
          <Link href="/products?category=sets" className="hv-hero-alt">دیدن ست‌ها</Link>
        </div>
      </div>

      <div className="hv-hero-art">
        <Link href={`/products/${featured.slug}`} className="hv-hero-main" aria-label={`مشاهده ${featured.name}`}>
          <Image
            src={featured.image}
            alt={featured.name}
            fill
            priority
            sizes="(max-width: 700px) 86vw, 36vw"
          />
          <span className="hv-hero-main-tag">
            {featured.category ? <small>{featured.category}</small> : null}
            <strong>{featured.name}</strong>
          </span>
        </Link>

        {secondary ? (
          <Link href={`/products/${secondary.slug}`} className="hv-hero-side" aria-label={`مشاهده ${secondary.name}`}>
            <Image src={secondary.image} alt={secondary.name} fill priority sizes="(max-width: 700px) 30vw, 17vw" />
            <span className="hv-hero-side-tag">{secondary.name}</span>
          </Link>
        ) : null}
      </div>
    </section>
  );
}
