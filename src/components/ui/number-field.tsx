"use client";

import * as React from "react";
import { Minus, Plus } from "@/components/ui/hugeicons";
import { cn, en, fa } from "@/lib/utils";

export interface NumberFieldProps {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  id?: string;
  name?: string;
  "aria-label"?: string;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** عدد. Plus sits at the inline-start (right in RTL), display uses Persian digits. */
export function NumberField({
  value,
  defaultValue = 0,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  disabled = false,
  className,
  id,
  name,
  "aria-label": ariaLabel = "عدد",
}: NumberFieldProps) {
  const [internal, setInternal] = React.useState(defaultValue);
  const [draft, setDraft] = React.useState<string | null>(null);
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const raw = value ?? internal;
  const current = clamp(Number.isFinite(raw) ? raw : 0, low, high);
  const delta = Number.isFinite(step) && step > 0 ? step : 1;

  const format = React.useCallback(
    (n: number) => fa(Number.isFinite(n) ? n : 0).replace(".", "٫"),
    [],
  );

  function set(next: number) {
    if (!Number.isFinite(next)) return;
    const clamped = clamp(next, low, high);
    if (value === undefined) setInternal(clamped);
    onChange?.(clamped);
  }

  function commit() {
    if (draft === null) return;
    const trimmed = draft.trim();
    if (trimmed === "" || trimmed === "-" || trimmed === "٫") {
      set(Number.isFinite(low) ? low : current);
    }
    setDraft(null);
  }

  const button =
    "flex w-10 shrink-0 cursor-pointer items-center justify-center text-muted-foreground transition-colors duration-(--motion) ease-motion motion-reduce:transition-none hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div
      dir="rtl"
      role="group"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={cn(
        "inline-flex h-10 items-stretch overflow-hidden rounded-field border-line-field border-input bg-field shadow-field",
        "transition-colors duration-(--motion) ease-motion motion-reduce:transition-none",
        "focus-within:border-transparent focus-within:ring-2 focus-within:ring-ring/60",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50",
        "supports-[-webkit-touch-callout:none]:text-base",
        className,
      )}
    >
      <button
        type="button"
        aria-label="افزایش"
        disabled={disabled || current >= high}
        onClick={() => {
          set(current + delta);
          setDraft(null);
        }}
        className={button}
      >
        <Plus className="size-4" aria-hidden="true" />
      </button>

      <input
        id={id}
        name={name}
        type="text"
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuenow={current}
        aria-valuemin={Number.isFinite(low) ? low : undefined}
        aria-valuemax={Number.isFinite(high) ? high : undefined}
        aria-valuetext={format(current)}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        value={draft ?? format(current)}
        onFocus={() => {
          if (draft === null) setDraft(format(current));
        }}
        onBlur={commit}
        onChange={(event) => {
          const normalized = en(event.target.value)
            .replace(/[٬,\s]/g, "")
            .replace(/٫/g, ".")
            .replace(/[^\d.-]/g, "");
          if (normalized === "" || normalized === "-" || normalized === ".") {
            setDraft(normalized === "." ? "٫" : normalized);
            return;
          }
          const parsed = Number(normalized);
          if (!Number.isFinite(parsed)) return;
          const next = clamp(parsed, low, high);
          set(next);
          setDraft(format(next));
        }}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === "ArrowUp") {
            event.preventDefault();
            set(current + delta);
            setDraft(null);
          } else if (event.key === "ArrowDown") {
            event.preventDefault();
            set(current - delta);
            setDraft(null);
          } else if (event.key === "Home" && Number.isFinite(low)) {
            event.preventDefault();
            set(low);
            setDraft(null);
          } else if (event.key === "End" && Number.isFinite(high)) {
            event.preventDefault();
            set(high);
            setDraft(null);
          } else if (event.key === "Escape") {
            event.preventDefault();
            setDraft(null);
          }
        }}
        className="w-14 min-w-0 border-s border-e border-input bg-transparent text-center text-sm font-semibold text-foreground outline-none disabled:cursor-not-allowed supports-[-webkit-touch-callout:none]:text-base"
      />

      <button
        type="button"
        aria-label="کاهش"
        disabled={disabled || current <= low}
        onClick={() => {
          set(current - delta);
          setDraft(null);
        }}
        className={button}
      >
        <Minus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Usage:
 * ```tsx
 * const [quantity, setQuantity] = React.useState(1);
 *
 * <NumberField
 *   value={quantity}
 *   onChange={setQuantity}
 *   min={1}
 *   max={20}
 *   aria-label="تعداد محصول"
 * />
 * ```
 */
