'use client';

import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** VibeKit rule: motion is always optional. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function hasFinePointer(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

/**
 * Magnetic hover surface from the VibeKit rulebook: the control drifts toward
 * the pointer by a fraction of its offset from centre, follows with a fast
 * ease-out, and springs home when the pointer leaves. Touch and reduced-motion
 * users get the plain control.
 */
export function Magnetic({
  children,
  className,
  strength = 0.32,
}: {
  children: ReactNode;
  className?: string;
  strength?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  const handleMove = (event: PointerEvent<HTMLSpanElement>) => {
    const el = ref.current;
    if (!el || !hasFinePointer() || prefersReducedMotion()) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - (rect.left + rect.width / 2)) * strength;
    const y = (event.clientY - (rect.top + rect.height / 2)) * strength;
    el.style.setProperty('--vk-mx', `${x.toFixed(1)}px`);
    el.style.setProperty('--vk-my', `${y.toFixed(1)}px`);
    el.classList.add('is-pulling');
  };

  const handleLeave = () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--vk-mx', '0px');
    el.style.setProperty('--vk-my', '0px');
    el.classList.remove('is-pulling');
  };

  return (
    <span
      ref={ref}
      className={cn('vk-magnetic', className)}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      onPointerCancel={handleLeave}
    >
      {children}
    </span>
  );
}

/**
 * Scroll-triggered entrance for the long homepage. Content is never hidden
 * until the client observes it off-screen, so SSR, no-JS and reduced-motion
 * visitors see the full page.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || typeof IntersectionObserver === 'undefined') return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.95 && rect.bottom > 0) {
      el.setAttribute('data-vk-visible', 'true');
      return;
    }

    el.setAttribute('data-vk-armed', 'true');
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          el.setAttribute('data-vk-visible', 'true');
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -7% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={cn('vk-reveal', className)}
      style={{ '--vk-delay': `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
}
