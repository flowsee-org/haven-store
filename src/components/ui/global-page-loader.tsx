'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Loader2 } from '@/components/ui/hugeicons';

/**
 * Global page loader that appears on client-side navigation.
 *
 * A click can lead to many outcomes: a pathname change, a query-only
 * change, a cancelled/superseded navigation, or no navigation at all.
 * Listening only for the route change is not enough — cancelled or
 * normalized navigations (e.g. `/products/` vs `/products`) never change
 * the route key, so the loader would sit behind its failsafe timeout.
 *
 * The loader therefore closes on the FIRST of these signals:
 * 1. The React route key (pathname + search) changes.
 * 2. `window.location` reaches the clicked target URL (polling), even if
 *    the router state has not caught up yet.
 * 3. The user cancels the pending navigation with Back (`popstate` landing
 *    back on the origin URL) or it turns into a hash-only jump.
 * 4. The page is restored from the back/forward cache (`pageshow`).
 * 5. A failsafe timeout — the overlay can never lock the page.
 */
function normalizeKey(pathname: string, search: string): string {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return `${path}?${search.replace(/^\?/, '')}`;
}

function locationKey(): string {
  return normalizeKey(window.location.pathname, window.location.search);
}

const SAFETY_TIMEOUT_MS = 3000;
const POLL_INTERVAL_MS = 80;

function PageLoaderInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const previousRouteKeyRef = useRef<string | null>(null);
  const pendingTargetRef = useRef<string | null>(null);
  const originKeyRef = useRef<string | null>(null);
  const sawTargetRef = useRef(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const finishLoading = useCallback(() => {
    pendingTargetRef.current = null;
    originKeyRef.current = null;
    sawTargetRef.current = false;
    if (safetyTimerRef.current) {
      clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setProgress(100);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      setIsLoading(false);
      setProgress(0);
      hideTimerRef.current = null;
    }, 180);
  }, []);

  const startLoading = useCallback(
    (targetKey: string) => {
      clearTimers();
      pendingTargetRef.current = targetKey;
      originKeyRef.current = locationKey();
      sawTargetRef.current = locationKey() === targetKey;
      setProgress(0);
      setIsLoading(true);
      safetyTimerRef.current = setTimeout(finishLoading, SAFETY_TIMEOUT_MS);

      // Signal 2: close as soon as the browser URL reaches the target,
      // without waiting for React state to catch up.
      pollTimerRef.current = setInterval(() => {
        if (pendingTargetRef.current === null) return;
        const current = locationKey();
        if (current === pendingTargetRef.current) {
          sawTargetRef.current = true;
          finishLoading();
        } else if (sawTargetRef.current) {
          // Target was reached, then the URL moved on (superseded nav).
          finishLoading();
        }
      }, POLL_INTERVAL_MS);
    },
    [clearTimers, finishLoading]
  );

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

      const targetKey = normalizeKey(url.pathname, url.search);
      // Same pathname + query (includes hash-only and exact same-page links):
      // there is no route change to wait for, so never show the loader.
      if (targetKey === locationKey()) return;

      startLoading(targetKey);
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => document.removeEventListener('click', handleClick, { capture: true });
  }, [startLoading]);

  // 2. Clear the loader once the React route (path or query) has changed.
  const routeKey = normalizeKey(pathname ?? '', searchParams?.toString() ?? '');
  useEffect(() => {
    if (previousRouteKeyRef.current === null) {
      previousRouteKeyRef.current = routeKey;
      return;
    }
    if (previousRouteKeyRef.current !== routeKey) {
      previousRouteKeyRef.current = routeKey;
      // Signal 1: a committed route change ends any pending loader, and a
      // superseded target (reached-then-left) is handled by the poll above.
      if (pendingTargetRef.current !== null) finishLoading();
    }
  }, [routeKey, finishLoading]);

  // 3. Browser back / forward and hash jumps.
  useEffect(() => {
    const handlePopState = () => {
      const current = locationKey();
      // Signal 3a: Back cancelled the pending navigation (landed on origin).
      if (pendingTargetRef.current !== null && current === originKeyRef.current) {
        finishLoading();
        return;
      }
      if (previousRouteKeyRef.current !== null && previousRouteKeyRef.current === current) return;
      // A real back/forward navigation: show feedback; the poll sees the
      // URL already equals the target and closes it right away.
      startLoading(current);
    };

    const handleHashChange = () => {
      // Signal 3b: hash-only jump — the route never changed.
      if (pendingTargetRef.current !== null && locationKey() === originKeyRef.current) {
        finishLoading();
      }
    };

    const handlePageShow = () => {
      // Signal 4: restored from the back/forward cache.
      if (pendingTargetRef.current !== null) finishLoading();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [startLoading, finishLoading]);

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
