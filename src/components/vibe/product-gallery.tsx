'use client';

import Image from 'next/image';
import {
  useCallback,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { ChevronLeft, ChevronRight, ImageIcon } from '@/components/ui/hugeicons';
import { toPersianDigits } from '@/lib/iranian/currency';
import type { HavenProduct } from '@/lib/mock-products';

/**
 * Interactive VibeKit gallery: spring arrows, swipe/drag with a soft follow,
 * keyboard arrows and scroll-snap thumbnails. Stock and product data are
 * untouched — this component only presents the product's own photos.
 */
export function VibeProductGallery({ product: p }: { product: HavenProduct }) {
  const images = [...new Set([p.image, ...p.gallery].filter(Boolean))];
  const [index, setIndex] = useState(0);
  const activeIndex = images.length > 0 ? index % images.length : 0;
  const activeImage = images[activeIndex] ?? p.image;
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; delta: number } | null>(null);

  const goTo = useCallback(
    (next: number) => {
      if (images.length < 2) return;
      setIndex(((next % images.length) + images.length) % images.length);
    },
    [images.length],
  );
  const goPrev = useCallback(() => goTo(activeIndex - 1), [activeIndex, goTo]);
  const goNext = useCallback(() => goTo(activeIndex + 1), [activeIndex, goTo]);

  const resetDrag = () => {
    dragRef.current = null;
    const stage = stageRef.current;
    if (!stage) return;
    stage.classList.remove('is-dragging');
    stage.style.setProperty('--vk-gallery-drag', '0px');
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (images.length < 2) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if ((event.target as HTMLElement | null)?.closest('button, a')) return;
    dragRef.current = { startX: event.clientX, delta: 0 };
    stageRef.current?.classList.add('is-dragging');
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture can be unavailable */
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    drag.delta = event.clientX - drag.startX;
    const clamped = Math.max(-140, Math.min(140, drag.delta * 0.55));
    stageRef.current?.style.setProperty('--vk-gallery-drag', `${clamped}px`);
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag) return;
    const delta = drag.delta;
    resetDrag();
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer capture may already be gone */
    }
    if (cancelled) return;
    if (delta > 56) goPrev();
    else if (delta < -56) goNext();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (images.length < 2) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goNext();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      goPrev();
    }
  };

  return (
    <div className="vk-pd-gallery">
      <div
        ref={stageRef}
        className="vk-pd-stage"
        role="region"
        aria-roledescription="carousel"
        aria-label={`گالری تصاویر ${p.name}`}
        tabIndex={images.length > 1 ? 0 : undefined}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => handlePointerEnd(event)}
        onPointerCancel={(event) => handlePointerEnd(event, true)}
      >
        <div className="vk-pd-track">
          {activeImage ? (
            <div className="vk-pd-slide" key={`${activeImage}-${activeIndex}`}>
              <Image
                src={activeImage}
                alt={`${p.name} — تصویر ${toPersianDigits(activeIndex + 1)}`}
                fill
                priority={activeIndex === 0}
                sizes="(max-width: 960px) 100vw, 52vw"
                draggable={false}
              />
            </div>
          ) : (
            <div className="vk-pd-slide vk-pd-slide--empty" key="empty">
              <ImageIcon size={28} aria-hidden="true" />
            </div>
          )}
        </div>

        {images.length > 1 ? (
          <>
            <button
              type="button"
              className="vk-pd-nav vk-pd-nav--prev"
              aria-label="تصویر قبلی"
              onClick={goPrev}
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="vk-pd-nav vk-pd-nav--next"
              aria-label="تصویر بعدی"
              onClick={goNext}
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>
            <span className="vk-pd-count" aria-live="polite" aria-atomic="true">
              {toPersianDigits(activeIndex + 1)} از {toPersianDigits(images.length)}
            </span>
          </>
        ) : null}
      </div>

      {images.length > 1 ? (
        <div className="vk-pd-thumbs" role="group" aria-label="تصاویر محصول">
          {images.map((src, imageIndex) => (
            <button
              key={src}
              type="button"
              className={`vk-pd-thumb${activeIndex === imageIndex ? ' is-active' : ''}`}
              aria-label={`دیدن تصویر ${toPersianDigits(imageIndex + 1)} از ${p.name}`}
              aria-pressed={activeIndex === imageIndex}
              onClick={() => setIndex(imageIndex)}
            >
              <Image src={src} alt="" fill sizes="78px" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
