'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from '@/components/ui/hugeicons';

export type ToastTone = 'success' | 'error' | 'info';

type ToastItem = {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
};

type ToastInput = {
  title: string;
  description?: string;
  tone?: ToastTone;
};

let nextToastId = 0;
let currentToasts: ToastItem[] = [];
const toastListeners = new Set<(items: ToastItem[]) => void>();
const toastTimers = new Map<number, ReturnType<typeof setTimeout>>();

function publishToasts() {
  for (const listener of toastListeners) listener(currentToasts);
}

function dismissToast(id: number) {
  currentToasts = currentToasts.filter((item) => item.id !== id);
  const timer = toastTimers.get(id);
  if (timer) {
    clearTimeout(timer);
    toastTimers.delete(id);
  }
  publishToasts();
}

/**
 * VibeKit toast dispatcher. Keeps a small module-level queue so a toast sent
 * just before a page swaps state (for example the last cart item being
 * removed) is still shown by the newly mounted toaster.
 */
export function toast(input: ToastInput): number {
  if (typeof window === 'undefined') return 0;
  const id = ++nextToastId;
  const item: ToastItem = {
    id,
    title: input.title,
    description: input.description,
    tone: input.tone ?? 'info',
  };
  currentToasts = [...currentToasts.slice(-2), item];
  const timer = setTimeout(() => dismissToast(id), 4600);
  toastTimers.set(id, timer);
  publishToasts();
  return id;
}

export function VibeToaster({ offset = 'default' }: { offset?: 'default' | 'cart' }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const listener = (items: ToastItem[]) => setToasts(items);
    toastListeners.add(listener);
    setToasts(currentToasts);
    return () => {
      toastListeners.delete(listener);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      className={`vk-toaster${offset === 'cart' ? ' vk-toaster--cart' : ''}`}
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={`vk-toast is-${item.tone}`}
          role={item.tone === 'error' ? 'alert' : 'status'}
        >
          <span className="vk-toast-icon" aria-hidden="true">
            {item.tone === 'success' ? (
              <CheckCircle2 size={18} />
            ) : item.tone === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <Info size={18} />
            )}
          </span>
          <span className="vk-toast-copy">
            <strong>{item.title}</strong>
            {item.description ? <small>{item.description}</small> : null}
          </span>
          <button
            type="button"
            className="vk-toast-close"
            aria-label="بستن پیام"
            onClick={() => dismissToast(item.id)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
}
