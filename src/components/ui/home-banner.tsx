'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useReducedMotion } from 'framer-motion';

export type BannerSlide = {
  slug: string;
  name: string;
  image: string;
  /** Real product category, shown as a label above the product name. */
  category?: string;
};

/**
 * Product banner. Every slide is a live product: its own photo, its own name
 * and a link to its page. Cycles through slides every few seconds; the dots
 * switch slides manually. Rotation pauses under reduced-motion settings.
 */
export function HomeBanner({ slides, interval = 6000 }: { slides: BannerSlide[]; interval?: number }) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const touchStart = useRef<number | null>(null);
  const count = slides.length;

  useEffect(() => {
    if (reduceMotion || count < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), interval);
    return () => window.clearInterval(timer);
  }, [count, interval, reduceMotion]);

  return (
    <section className="ds-banner" aria-roledescription="carousel" aria-label="محصولات منتخب هاون"
      onTouchStart={(event) => { touchStart.current = event.touches[0].clientX; }}
      onTouchEnd={(event) => {
        if (touchStart.current === null || count < 2) return;
        const distance = event.changedTouches[0].clientX - touchStart.current;
        if (Math.abs(distance) > 50) setIndex((current) => (current + (distance > 0 ? 1 : -1) + count) % count);
        touchStart.current = null;
      }}
    >
      {slides.map((slide, position) => {
        const active = position === index;
        return (
          <Link
            key={slide.slug}
            href={`/products/${slide.slug}`}
            className={`ds-banner-slide${active ? ' is-active' : ''}`}
            aria-hidden={!active}
            tabIndex={active ? 0 : -1}
          >
            <span className="ds-banner-media">
              {!hidden[slide.slug] && (
                <Image
                  src={slide.image}
                  alt={slide.name}
                  fill
                  priority={position === 0}
                  sizes="(max-width: 700px) 55vw, 40vw"
                  className="ds-banner-img"
                  onError={() => setHidden((current) => ({ ...current, [slide.slug]: true }))}
                />
              )}
            </span>
            <span className="ds-banner-copy">
              <small>هاون{slide.category ? ` · ${slide.category}` : ''}</small>
              <strong>{slide.name}</strong>
              <span className="ds-banner-cta">
                دیدن محصول <ArrowLeft size={15} aria-hidden="true" />
              </span>
            </span>
          </Link>
        );
      })}
      {count > 1 && (
        <div className="ds-banner-dots">
          {slides.map((slide, position) => (
            <button
              key={slide.slug}
              type="button"
              className={position === index ? 'is-active' : ''}
              aria-label={slide.name}
              aria-current={position === index}
              onClick={() => setIndex(position)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
