'use client';

import { useCallback, useEffect, useState } from 'react';

/* ------------------------------------------------------------------ */
/* Product comparison list, kept in browser storage. Up to three       */
/* products can be compared side by side; every surface that calls     */
/* useCompare() stays in sync through module listeners and the storage */
/* event, and the header counter always reflects the same selection.   */
/* ------------------------------------------------------------------ */

export const COMPARE_STORAGE_KEY = 'haven-compare';
export const MAX_COMPARE = 3;

type CompareListener = (slugs: string[]) => void;

let cachedSlugs: string[] = [];
let hydrated = false;
const listeners = new Set<CompareListener>();

function normalize(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const slug = item.trim();
    if (!slug || unique.includes(slug)) continue;
    unique.push(slug);
    if (unique.length >= MAX_COMPARE) break;
  }
  return unique;
}

function readLocal(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return normalize(JSON.parse(window.localStorage.getItem(COMPARE_STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function publish(next: string[]) {
  const normalized = normalize(next);
  const changed =
    normalized.length !== cachedSlugs.length ||
    normalized.some((slug, index) => slug !== cachedSlugs[index]);
  cachedSlugs = normalized;
  hydrated = true;
  if (!changed) return;
  for (const listener of listeners) listener(cachedSlugs);
}

function write(next: string[]) {
  const normalized = normalize(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* storage can be full or blocked */
    }
  }
  publish(normalized);
}

export function readCompareSlugs(): string[] {
  const local = readLocal();
  if (!hydrated) publish(local);
  return cachedSlugs;
}

/** Selected product slugs for comparison, persisted in the browser. */
export function useCompare() {
  const [slugs, setSlugs] = useState<string[]>(() => (hydrated ? cachedSlugs : []));

  useEffect(() => {
    const listener: CompareListener = (next) => setSlugs(next);
    listeners.add(listener);
    if (!hydrated) publish(readLocal());
    else setSlugs(cachedSlugs);

    const onStorage = (event: StorageEvent) => {
      if (event.key === COMPARE_STORAGE_KEY) publish(readLocal());
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const toggle = useCallback((slug: string): 'added' | 'removed' | 'full' => {
    const current = hydrated ? cachedSlugs : readLocal();
    if (current.includes(slug)) {
      write(current.filter((item) => item !== slug));
      return 'removed';
    }
    if (current.length >= MAX_COMPARE) return 'full';
    write([...current, slug]);
    return 'added';
  }, []);

  const remove = useCallback((slug: string) => {
    const current = hydrated ? cachedSlugs : readLocal();
    if (!current.includes(slug)) return;
    write(current.filter((item) => item !== slug));
  }, []);

  return {
    slugs,
    count: slugs.length,
    isFull: slugs.length >= MAX_COMPARE,
    toggle,
    remove,
  };
}
