'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

/**
 * Global page loader that appears on client-side navigation.
 *
 * A navigation can change the pathname, only the query string, or neither
 * (same-page links, hash-only links, prevented clicks). The loader therefore:
 * 1. Ignores clicks that stay on the current pathname + query.
 * 2. Clears when either the pathname or the search params change.
 * 3. Always clears itself after a failsafe timeout, so it can never lock
 *    the page behind the overlay.
 */
function PageLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const previousRouteKeyRef = useRef<string | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const finishLoading = useCallback(() => {
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    setProgress(100);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      setProgress(0);
      hideTimerRef.current = null;
    }, 180);
  }, []);

  const startLoading = useCallback(() => {
    clearTimers();
    setProgress(0);
    setIsLoading(true);
    // Failsafe: if the route never changes (prevented click, failed
    // navigation, same-page target), the loader still cannot get stuck.
    safetyTimerRef.current = setTimeout(finishLoading, 3000);
  }, [clearTimers, finishLoading]);

  // 1. Global click listener — instant feedback for real navigations only.
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const link = target?.closest?.('a');
      if (!link) return;
      if (link.hasAttribute('download')) return;
      if (link.getAttribute('target') === '_blank') return;

      const href = link.getAttribute('href');
      if (!href) return;

      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;

      // Same pathname + query (includes hash-only and exact same-page links):
      // there is no route change to wait for, so never show the loader.
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;

      startLoading();
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, [startLoading]);

  // 2. Clear the loader once the route (path or query) has actually changed.
  const routeKey = `${pathname ?? ''}?${searchParams?.toString() ?? ''}`;
  useEffect(() => {
    if (previousRouteKeyRef.current === null) {
      previousRouteKeyRef.current = routeKey;
      return;
    }
    if (previousRouteKeyRef.current !== routeKey) {
      previousRouteKeyRef.current = routeKey;
      finishLoading();
    }
  }, [routeKey, finishLoading]);

  // 3. Browser back / forward.
  useEffect(() => {
    const handlePopState = () => {
      const currentKey = `${window.location.pathname}?${window.location.search.replace(/^\?/, '')}`;
      if (previousRouteKeyRef.current !== null && previousRouteKeyRef.current === currentKey) return;
      startLoading();
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [startLoading]);

  // Never leave timers running after unmount.
  useEffect(() => clearTimers, [clearTimers]);

  if (!isLoading) return null;

  return (
    <div
      className="global-page-loader"
      role="status"
      aria-label="در حال بارگذاری صفحه"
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

export function GlobalPageLoader() {
  return (
    <Suspense fallback={null}>
      <PageLoaderInner />
    </Suspense>
  );
}
