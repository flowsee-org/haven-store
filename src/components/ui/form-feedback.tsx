'use client';

import { useCallback, useState, type ReactNode, type SetStateAction } from 'react';
import { AlertCircle, CheckCircle2 } from '@/components/ui/hugeicons';

/**
 * Persian form feedback primitives shared by the storefront forms.
 * A field error sits under its own input; a form alert sits above the submit.
 */

/** Inline, per-field error. Pair it with `aria-invalid` + `aria-describedby` on the input. */
export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <span className="field-error" id={id} role="alert">
      <AlertCircle size={12} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

/** Form-level error for problems that are not tied to a single field. */
export function FormAlert({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <div className="form-alert" id={id} role="alert">
      <AlertCircle size={16} aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
}

/** Form-level confirmation. */
export function FormNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="form-note" role="status">
      <CheckCircle2 size={13} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

/** Per-field Persian error state, with helpers that keep submit handlers short. */
export function useFieldErrors<K extends string>() {
  const [errors, setErrors] = useState<FieldErrors<K>>({});

  const setAll = useCallback((next: SetStateAction<FieldErrors<K>>) => setErrors(next), []);

  const setError = useCallback((field: K, message: string) => {
    setErrors((current) => ({ ...current, [field]: message }));
  }, []);

  const clearError = useCallback((field: K) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }, []);

  const reset = useCallback(() => setErrors({}), []);

  return {
    errors,
    setAll,
    setError,
    clearError,
    reset,
    count: Object.keys(errors).length,
  };
}

/**
 * Focuses and scrolls back to the first invalid field. Retries for a few frames
 * so it also works when React commits the new error state after the handler.
 */
export function focusFirstInvalid(form: HTMLFormElement | null) {
  if (!form) return;

  let attempts = 0;

  const focusField = () => {
    const field = form.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (field) {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (attempts < 8) {
      attempts += 1;
      window.setTimeout(focusField, 40);
    }
  };

  focusField();
}
