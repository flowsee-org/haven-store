'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from '@/components/ui/auth-modal';

/* ------------------------------------------------------------------ */
/* Shared address book store. Addresses are kept in localStorage for    */
/* guests and preview mode, and synced with the signed-in customer's    */
/* Address rows (API `/api/account/addresses`) so they follow the       */
/* account across devices.                                              */
/* ------------------------------------------------------------------ */

export interface SavedAddress {
  id: string;
  title: string;
  recipientName: string;
  recipientPhone: string;
  city: string;
  postalCode: string;
  addressLine: string;
  isDefault: boolean;
}

const ADDRESSES_KEY = 'haven-addresses';
const ADDRESSES_ACCOUNT_KEY = 'haven-addresses-account';
const ADDRESSES_EVENT = 'haven:addresses-changed';

type AddressesListener = (addresses: SavedAddress[]) => void;

let cachedAddresses: SavedAddress[] = [];
let hydrated = false;
let activePhone: string | null = null;
let syncedPhone: string | null | undefined = undefined;
let syncInFlight: Promise<void> | null = null;
let accountSyncEnabled = false;
const listeners = new Set<AddressesListener>();

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeAddress(value: unknown): SavedAddress | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  const id = typeof item.id === 'string' && item.id ? item.id : makeId();
  return {
    id,
    title: String(item.title ?? ''),
    recipientName: String(item.recipientName ?? ''),
    recipientPhone: String(item.recipientPhone ?? ''),
    city: String(item.city ?? ''),
    postalCode: String(item.postalCode ?? ''),
    addressLine: String(item.addressLine ?? ''),
    isDefault: Boolean(item.isDefault),
  };
}

function normalizeAddresses(value: unknown): SavedAddress[] {
  if (!Array.isArray(value)) return [];
  const list: SavedAddress[] = [];
  for (const item of value) {
    const address = normalizeAddress(item);
    if (address) list.push(address);
  }
  return list;
}

function addressSignature(address: SavedAddress): string {
  return [
    address.title,
    address.recipientName,
    address.recipientPhone,
    address.city,
    address.postalCode,
    address.addressLine,
  ]
    .map((part) => part.trim().toLowerCase())
    .join('|');
}

function publishAddresses(next: SavedAddress[]) {
  const normalized = normalizeAddresses(next);
  const changed = JSON.stringify(normalized) !== JSON.stringify(cachedAddresses);
  cachedAddresses = normalized;
  hydrated = true;
  if (!changed) return;
  for (const listener of listeners) listener(cachedAddresses);
}

function writeLocalAddresses(next: SavedAddress[]) {
  const normalized = normalizeAddresses(next);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ADDRESSES_KEY, JSON.stringify(normalized));
    } catch {
      /* storage can be full or blocked */
    }
    window.dispatchEvent(new CustomEvent(ADDRESSES_EVENT));
  }
  publishAddresses(normalized);
}

export function readAddresses(): SavedAddress[] {
  if (typeof window === 'undefined') return [];
  try {
    return normalizeAddresses(JSON.parse(window.localStorage.getItem(ADDRESSES_KEY) ?? '[]'));
  } catch {
    return [];
  }
}

export function writeAddresses(list: SavedAddress[]) {
  writeLocalAddresses(list);
}

function readOwner(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ADDRESSES_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

function writeOwner(phone: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ADDRESSES_ACCOUNT_KEY, phone);
  } catch {
    /* storage can be full or blocked */
  }
}

interface AddressesResponse {
  addresses?: unknown;
  address?: unknown;
  preview?: boolean;
  error?: string;
}

async function fetchAddressesJson(input: string, init?: RequestInit): Promise<AddressesResponse> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch {
    throw new Error('ارتباط با سرور برقرار نشد. اتصالت را بررسی کن و دوباره تلاش کن.');
  }
  const body = (await response.json().catch(() => null)) as AddressesResponse | null;
  if (!response.ok) {
    const message =
      body && typeof body.error === 'string' && body.error
        ? body.error
        : 'درخواست آدرس انجام نشد. دوباره تلاش کن.';
    throw new Error(message);
  }
  return body ?? {};
}

function removeLocally(list: SavedAddress[], id: string): SavedAddress[] {
  const next = list.filter((item) => item.id !== id);
  if (next.length > 0 && !next.some((item) => item.isDefault)) {
    next[0] = { ...next[0], isDefault: true };
  }
  return next;
}

function setDefaultLocally(list: SavedAddress[], id: string): SavedAddress[] {
  return list.map((item) => ({ ...item, isDefault: item.id === id }));
}

/**
 * Brings the browser's addresses and the signed-in account's Address rows into
 * step once per session change:
 * - signing in with guest addresses imports them into the account;
 * - signing in again mirrors the server list, so edits on another device show;
 * - signing out leaves the local snapshot in place.
 */
async function syncAccountAddresses(phone: string | null): Promise<void> {
  if (syncedPhone === phone) return;
  if (syncInFlight) {
    await syncInFlight;
    if (syncedPhone === phone) return;
  }

  const task = (async () => {
    if (phone === null) {
      accountSyncEnabled = false;
      syncedPhone = null;
      return;
    }
    try {
      const body = await fetchAddressesJson('/api/account/addresses', { cache: 'no-store' });
      if (body.preview || !Array.isArray(body.addresses)) {
        accountSyncEnabled = false;
        syncedPhone = phone;
        return;
      }

      const remote = normalizeAddresses(body.addresses);
      const owner = readOwner();
      const local = readAddresses();
      let account = remote;
      let importComplete = true;

      if (owner === null && local.length > 0) {
        const remoteSignatures = new Set(remote.map(addressSignature));
        const pending = local.filter((item) => !remoteSignatures.has(addressSignature(item)));
        if (pending.length > 0) {
          const ordered = [...pending].sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
          let importedList: SavedAddress[] | null = null;
          let importedCount = 0;

          for (const item of ordered) {
            try {
              const created = await fetchAddressesJson('/api/account/addresses', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  title: item.title,
                  recipientName: item.recipientName,
                  recipientPhone: item.recipientPhone,
                  city: item.city,
                  postalCode: item.postalCode,
                  addressLine: item.addressLine,
                  isDefault: remote.length === 0 ? item.isDefault : false,
                }),
              });
              if (created.preview || !Array.isArray(created.addresses)) {
                importComplete = false;
                break;
              }
              importedList = normalizeAddresses(created.addresses);
              importedCount += 1;
            } catch {
              importComplete = false;
              break;
            }
          }

          if (importedList) {
            const known = new Set(importedList.map(addressSignature));
            const leftover = ordered
              .slice(importedCount)
              .filter((item) => !known.has(addressSignature(item)));
            account = normalizeAddresses([...importedList, ...leftover]);
          } else {
            account = normalizeAddresses([...remote, ...local]);
          }
        }
      }

      accountSyncEnabled = true;
      if (importComplete) writeOwner(phone);
      writeLocalAddresses(account);
      syncedPhone = phone;
    } catch {
      accountSyncEnabled = false;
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
 * Saved delivery addresses shared by the checkout picker and the account
 * address manager. Guests keep them in localStorage; signed-in customers get
 * them from the account API keyed by phone number.
 */
export function useSavedAddresses() {
  const { user, loading: sessionLoading } = useSession();
  const [addresses, setAddresses] = useState<SavedAddress[]>(() =>
    hydrated ? cachedAddresses : []
  );
  const [ready, setReady] = useState(() => hydrated);

  useEffect(() => {
    const listener: AddressesListener = (next) => {
      setAddresses(next);
      setReady(true);
    };
    listeners.add(listener);
    if (!hydrated) publishAddresses(readAddresses());
    else setAddresses(cachedAddresses);
    setReady(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key === ADDRESSES_KEY) publishAddresses(readAddresses());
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
    void syncAccountAddresses(phone);
  }, [phone, sessionLoading]);

  const save = useCallback(async (address: SavedAddress): Promise<SavedAddress> => {
    const phoneAtSave = activePhone;
    if (phoneAtSave && accountSyncEnabled) {
      const current = hydrated ? cachedAddresses : readAddresses();
      const exists = current.some((item) => item.id === address.id);
      const payload = {
        title: address.title,
        recipientName: address.recipientName,
        recipientPhone: address.recipientPhone,
        city: address.city,
        postalCode: address.postalCode,
        addressLine: address.addressLine,
        isDefault: address.isDefault,
      };
      const body = await fetchAddressesJson(
        exists
          ? `/api/account/addresses/${encodeURIComponent(address.id)}`
          : '/api/account/addresses',
        {
          method: exists ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      if (!body.preview && Array.isArray(body.addresses)) {
        const list = normalizeAddresses(body.addresses);
        writeLocalAddresses(list);
        const saved = body.address ? normalizeAddress(body.address) : null;
        if (saved) return saved;
        const byId = exists ? list.find((item) => item.id === address.id) : null;
        if (byId) return byId;
        const bySignature = list.find(
          (item) => addressSignature(item) === addressSignature(address)
        );
        if (bySignature) return bySignature;
        if (list[0]) return list[0];
      }
    }

    const current = readAddresses();
    const exists = current.some((item) => item.id === address.id);
    let saved = address;
    if (!exists && !current.some((item) => item.isDefault)) {
      saved = { ...address, isDefault: true };
    }
    let next: SavedAddress[];
    if (saved.isDefault) {
      next = [
        saved,
        ...current
          .filter((item) => item.id !== saved.id)
          .map((item) => ({ ...item, isDefault: false })),
      ];
    } else {
      next = exists
        ? current.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...current];
    }
    writeLocalAddresses(next);
    return saved;
  }, []);

  const remove = useCallback(async (id: string) => {
    const current = hydrated ? cachedAddresses : readAddresses();
    const phoneAtRemove = activePhone;
    if (phoneAtRemove && accountSyncEnabled) {
      writeLocalAddresses(removeLocally(current, id));
      try {
        const body = await fetchAddressesJson(
          `/api/account/addresses/${encodeURIComponent(id)}`,
          { method: 'DELETE' }
        );
        if (!body.preview && Array.isArray(body.addresses)) {
          writeLocalAddresses(normalizeAddresses(body.addresses));
        }
      } catch {
        /* offline: the local list keeps the change; the next sync reconciles */
      }
      return;
    }
    writeLocalAddresses(removeLocally(current, id));
  }, []);

  const setDefault = useCallback(async (id: string) => {
    const current = hydrated ? cachedAddresses : readAddresses();
    const phoneAtDefault = activePhone;
    if (phoneAtDefault && accountSyncEnabled) {
      writeLocalAddresses(setDefaultLocally(current, id));
      try {
        const body = await fetchAddressesJson(
          `/api/account/addresses/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isDefault: true }),
          }
        );
        if (!body.preview && Array.isArray(body.addresses)) {
          writeLocalAddresses(normalizeAddresses(body.addresses));
        }
      } catch {
        /* offline: the local list keeps the change; the next sync reconciles */
      }
      return;
    }
    writeLocalAddresses(setDefaultLocally(current, id));
  }, []);

  return { addresses, ready, save, remove, setDefault };
}
