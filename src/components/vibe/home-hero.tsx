'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Sparkles } from '@/components/ui/hugeicons';
import { Magnetic } from '@/components/vibe/primitives';

export type HeroSlide = {
  slug: string;
  name: string;
  image: string;
  category?: string;
};

const ROTATE_MS = 6500;

/**
 * Homepage hero rebuilt on the VibeKit rules: editorial collage, magnetic CTA,
 * pointer parallax on fine pointers, slide switching with pill dots and an
 * autoplay that stops for reduced motion, hovering or off-screen tabs.
 */
export function VibeHero({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (slides.length < 2 || paused) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    let visible = true;
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            visible = entries.some((entry) => entry.isIntersecting);
          })
        : null;
    observer?.observe(sectionRef.current!);
    const timer = window.setInterval(() => {
      if (visible && document.visibilityState === 'visible') {
        setIndex((current) => (current + 1) % slides.length);
      }
    }, ROTATE_MS);
    return () => {
      window.clearInterval(timer);
      observer?.disconnect();
    };
  }, [slides.length, paused]);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLElement>) => {
    const el = sectionRef.current;
    if (!el || event.pointerType !== 'mouse') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--vk-px', px.toFixed(3));
    el.style.setProperty('--vk-py', py.toFixed(3));
  }, []);

  const resetPointer = useCallback(() => {
    const el = sectionRef.current;
    if (!el) return;
    el.style.setProperty('--vk-px', '0');
    el.style.setProperty('--vk-py', '0');
  }, []);

  if (slides.length === 0) return null;

  const active = slides[index % slides.length];
  const secondary = slides[(index + 1) % slides.length];
  const showSecondary = slides.length > 1 && secondary.slug !== active.slug;

  return (
    <section
      ref={sectionRef}
      className="vk-hero"
      aria-label="کالکشن روزمره هاون"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetPointer}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="vk-hero-copy">
        <span className="vk-hero-eyebrow">
          <i aria-hidden="true" />
          کالکشن روزمره هاون
        </span>
        <h2>
          راحتی،
          <br />
          <em>به سبک خودت</em>
        </h2>
        <p>
          شلوارهای نرم، بلوزهای آزاد و ست‌های آماده؛ برای خانه، مهمانی و هر روزی که خودت می‌سازی.
        </p>

        <div className="vk-hero-actions">
          <Magnetic>
            <Link href="/products" className="vk-pill vk-pill--solid">
              خرید کالکشن
              <ArrowLeft size={17} aria-hidden="true" />
            </Link>
          </Magnetic>
          <Magnetic>
            <Link href="/products?category=sets" className="vk-pill vk-pill--glass">
              دیدن ست‌ها
            </Link>
          </Magnetic>
        </div>

        <ul className="vk-hero-stats" aria-label="ویژگی‌های خرید از هاون">
          <li><strong>۲۴ ساعت</strong> آماده ارسال</li>
          <li><strong>۷ روز</strong> مهلت تعویض</li>
          <li><strong>کارت‌به‌کارت</strong> بدون درگاه</li>
        </ul>

        {slides.length > 1 ? (
          <div className="vk-hero-dots" role="group" aria-label="تصاویر کالکشن">
            {slides.map((slide, slideIndex) => (
              <button
                key={slide.slug}
                type="button"
                className={slideIndex === index ? 'is-active' : ''}
                aria-pressed={slideIndex === index}
                aria-label={`نمایش ${slide.name}`}
                onClick={() => setIndex(slideIndex)}
              />
            ))}
          </div>
        ) : null}
      </div>

      <div className="vk-hero-art">
        <Link
          href={`/products/${active.slug}`}
          className="vk-hero-main"
          aria-label={`مشاهده ${active.name}`}
        >
          <Image
            key={active.slug}
            src={active.image}
            alt={active.name}
            fill
            priority
            sizes="(max-width: 700px) 66vw, 36vw"
          />
          <span className="vk-hero-main-tag">
            {active.category ? <small>{active.category}</small> : null}
            <strong>{active.name}</strong>
          </span>
        </Link>

        {showSecondary ? (
          <Link
            href={`/products/${secondary.slug}`}
            className="vk-hero-side"
            aria-label={`مشاهده ${secondary.name}`}
          >
            <Image
              src={secondary.image}
              alt={secondary.name}
              fill
              sizes="(max-width: 700px) 36vw, 18vw"
            />
            <span className="vk-hero-side-tag">{secondary.name}</span>
          </Link>
        ) : null}

        <span className="vk-hero-seal" aria-hidden="true">
          <Sparkles size={13} />
          <strong>هاون</strong>
          <small>دوخت تمیز</small>
        </span>
      </div>
    </section>
  );
}
