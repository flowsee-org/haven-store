'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/components/ui/auth-modal';

export const FAVORITES_STORAGE_KEY = 'haven-favorites';
const FAVORITES_ACCOUNT_KEY = 'haven-favorites-account';

type SavedListener = (saved: string[]) => void;

let cachedSaved: string[] = [];
let hydrated = false;
let activePhone: string | null = null;
let syncedPhone: string | null | undefined = undefined;
let syncInFlight: Promise<void> | null = null;
const listeners = new Set<SavedListener>();

function normalizeSaved(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const slug = item.trim();
    if (slug) unique.add(slug);
  }
  return Array.from(unique);
}

function readLocalSaved(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    return normalizeSaved(JSON.parse(window.localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

function readOwner(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(FAVORITES_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function writeOwner(phone: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FAVORITES_ACCOUNT_KEY, phone);
  } catch {
    /* storage can be full or blocked */
  }
}

function publishSaved(next: string[]) {
  const normalized = normalizeSaved(next);
  const changed =
    normalized.length !== cachedSaved.length ||
    normalized.some((slug, index) => slug !== cachedSaved[index]);
  cachedSaved = normalized;
  hydrated = true;
  if (!changed) return;
  for (const listener of listeners) listener(cachedSaved);
}

function writeLocalSaved(next: string[]) {
  const normalized = normalizeSaved(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      /* storage can be full or blocked */
    }
  }
  publishSaved(normalized);
}

/**
 * Brings the browser's list and the signed-in account's Favorite rows into
 * step once per session change:
 * - signing in imports favorites picked as a guest;
 * - signing in again with the same account mirrors the server list, so a
 *   removal made on another device is not brought back by a stale cache;
 * - signing out leaves the local snapshot in place (favorites are not cleared).
 */
async function syncAccountFavorites(phone: string | null): Promise<void> {
  if (syncedPhone === phone) return;
  if (syncInFlight) {
    await syncInFlight;
    if (syncedPhone === phone) return;
  }

  const task = (async () => {
    if (phone === null) {
      syncedPhone = null;
      return;
    }
    try {
      const response = await fetch('/api/account/favorites', { cache: 'no-store' });
      if (!response.ok) {
        syncedPhone = phone;
        return;
      }
      const body = (await response.json().catch(() => null)) as
        | { favorites?: unknown; preview?: boolean }
        | null;
      if (!body || body.preview || !Array.isArray(body.favorites)) {
        syncedPhone = phone;
        return;
      }

      const remote = normalizeSaved(body.favorites);
      const owner = readOwner();
      const local = readLocalSaved();
      let account = remote;

      if (owner === null && local.length > 0) {
        const localOnly = local.filter((slug) => !remote.includes(slug));
        if (localOnly.length > 0) {
          const mergedResponse = await fetch('/api/account/favorites', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ slugs: localOnly }),
          });
          const mergedBody = mergedResponse.ok
            ? ((await mergedResponse.json().catch(() => null)) as
                | { favorites?: unknown; preview?: boolean }
                | null)
            : null;
          const stored =
            mergedBody && !mergedBody.preview && Array.isArray(mergedBody.favorites)
              ? normalizeSaved(mergedBody.favorites)
              : remote;
          // Keep guest picks in the local list even if a product has not made
          // it into the database yet.
          account = normalizeSaved([...stored, ...localOnly]);
        }
      }

      writeOwner(phone);
      writeLocalSaved(account);
      syncedPhone = phone;
    } catch {
      syncedPhone = phone;
    }
  })();

  syncInFlight = task;
  try {
    await task;
  } finally {
    if (syncInFlight === task) syncInFlight = null;
  }
}

/**
 * Saved products, kept in localStorage for guests and synced with the signed-in
 * customer's Favorite rows so the same list opens on every device.
 */
export function useSaved() {
  const { user, loading: sessionLoading } = useSession();
  const [saved, setSaved] = useState<string[]>(() => (hydrated ? cachedSaved : []));

  useEffect(() => {
    const listener: SavedListener = (next) => setSaved(next);
    listeners.add(listener);
    if (!hydrated) publishSaved(readLocalSaved());
    else setSaved(cachedSaved);

    const onStorage = (event: StorageEvent) => {
      if (event.key === FAVORITES_STORAGE_KEY) publishSaved(readLocalSaved());
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const phone = user?.phone ?? null;
  useEffect(() => {
    if (sessionLoading) return;
    activePhone = phone;
    void syncAccountFavorites(phone);
  }, [phone, sessionLoading]);

  const toggle = useCallback(async (slug: string) => {
    const current = hydrated ? cachedSaved : readLocalSaved();
    const wasSaved = current.includes(slug);
    const next = wasSaved ? current.filter((item) => item !== slug) : [...current, slug];
    writeLocalSaved(next);

    const phone = activePhone;
    if (!phone) return;
    try {
      await fetch('/api/account/favorites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, saved: !wasSaved }),
        keepalive: true,
      });
    } catch {
      /* offline: the local list remains and a later sign-in merges it */
    }
  }, []);

  return { saved, toggle };
}
