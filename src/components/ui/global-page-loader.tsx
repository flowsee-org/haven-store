'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Global page loader that appears on every client-side navigation.
 *
 * Strategy:
 * 1. A global click listener captures clicks on all `<a>` / `<Link>` elements
 *    and sets the loading state *before* the navigation begins, so the user
 *    sees instant feedback.
 * 2. A `usePathname` effect clears the loader once the new route has mounted.
 * 3. `popstate` (browser back/forward) and `hashchange` (admin tabs) are also
 *    covered.
 *
 * Placed once in the root layout so it covers the entire storefront and admin
 * panel — no per-page changes required.
 */
export function GlobalPageLoader() {
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const mountedRef = useRef(false);

  const startLoading = useCallback(() => {
    if (!mountedRef.current) return;
    setIsLoading(true);
    setProgress(0);
  }, []);

  const stopLoading = useCallback(() => {
    setProgress(100);
    setTimeout(() => setIsLoading(false), 250);
  }, []);

  // 1. Global click listener — shows the loader the instant a link is clicked.
  useEffect(() => {
    mountedRef.current = true;

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const link = target.closest('a');
      if (!link) return;
      // Ignore external links, mailto/tel, and anchor-only links.
      const href = link.getAttribute('href');
      if (!href || href.startsWith('http') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
      if (href.startsWith('#') && !href.includes('?')) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
      if (link.getAttribute('target') === '_blank') return;

      startLoading();
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, [startLoading]);

  // 2. Clear loader once the new route has finished mounting.
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    stopLoading();
  }, [pathname, stopLoading]);

  // 3. Browser back / forward.
  useEffect(() => {
    const handlePopState = () => {
      setIsLoading(true);
      setProgress(0);
      stopLoading();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [stopLoading]);

  // 4. Admin tab navigation (hash-only changes).
  useEffect(() => {
    const handleHashChange = () => {
      setIsLoading(true);
      setProgress(0);
      setTimeout(stopLoading, 400);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [stopLoading]);

  if (!isLoading) return null;

  return (
    <div
      className="global-page-loader"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        alignItems: 'center',
        background: 'color-mix(in srgb, #1f2430 88%, transparent)',
        color: '#fff',
        fontFamily: 'var(--font-iran-sans), Tahoma, sans-serif',
      }}
    >
      <div className="loader-spinner" style={{ fontSize: '28px', marginBottom: '12px' }}>
        <Loader2 style={{ animation: 'spin 1s linear infinite' }} />
      </div>
      <div style={{ fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>
        در حال بارگذاری…
      </div>
      <div
        className="loader-bar"
        style={{
          position: 'fixed',
          bottom: 0,
          insetInlineStart: 0,
          height: '4px',
          width: `${Math.min(progress, 100)}%`,
          background: '#bc264b',
          zIndex: 10000,
          transition: 'width 0.2s ease',
        }}
      />
    </div>
  );
}
