"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Content rendered at the inline-start edge (e.g. a country code). */
  startAddon?: React.ReactNode;
  /** Content rendered at the inline-end edge (e.g. a unit or icon). */
  endAddon?: React.ReactNode;
  /** Optional error message; renders below and sets aria-invalid. */
  error?: string;
}

/**
 * ورودی متن. Persian text is RTL by default; pass `dir="ltr"` for phone
 * numbers, emails and codes so digits keep their natural order.
 */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    type,
    startAddon,
    endAddon,
    error,
    id,
    dir,
    "aria-invalid": ariaInvalid,
    "aria-describedby": ariaDescribedBy,
    ...props
  },
  ref,
) {
  const autoId = React.useId();
  const errorId = `${id ?? autoId}-error`;
  const shownError = error?.trim();
  const describedBy = [ariaDescribedBy, shownError ? errorId : null].filter(Boolean).join(" ") || undefined;
  const invalid = shownError ? true : ariaInvalid;
  const grouped = Boolean(startAddon || endAddon);

  const input = (
    <input
      ref={ref}
      id={id}
      type={type}
      dir={grouped ? undefined : dir}
      aria-invalid={invalid}
      aria-describedby={describedBy}
      className={cn(
        "flex w-full min-w-0 text-sm text-foreground placeholder:text-muted-foreground/70",
        "transition-colors duration-(--motion) ease-motion motion-reduce:transition-none",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "supports-[-webkit-touch-callout:none]:text-base",
        grouped
          ? "h-full flex-1 bg-transparent px-0 text-inherit outline-none"
          : cn(
              "h-10 rounded-field border-line-field border-input bg-field px-3 shadow-field",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:border-transparent",
              "aria-invalid:border-destructive/60",
            ),
        className,
      )}
      {...props}
    />
  );

  if (!grouped) return withError(input, shownError, errorId);

  // The whole group takes the direction, so a `dir="ltr"` phone field puts «+۹۸» on the left.
  return withError(
    <div
      dir={dir}
      className={cn(
        "flex h-10 w-full items-center gap-2 rounded-field border-line-field border-input bg-field px-3 text-sm text-foreground shadow-field",
        "transition-colors duration-(--motion) ease-motion motion-reduce:transition-none",
        "focus-within:border-transparent focus-within:ring-2 focus-within:ring-ring/60",
        "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50",
        "supports-[-webkit-touch-callout:none]:text-base",
        invalid && "border-destructive/60",
      )}
    >
      {startAddon && <span className="shrink-0 text-muted-foreground">{startAddon}</span>}
      {input}
      {endAddon && <span className="shrink-0 text-muted-foreground">{endAddon}</span>}
    </div>,
    shownError,
    errorId,
  );
});

function withError(node: React.ReactNode, error: string | undefined, errorId: string) {
  if (!error) return node;
  return (
    <div className="space-y-1.5">
      {node}
      <p id={errorId} role="alert" className="text-xs text-destructive">
        {error}
      </p>
    </div>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium text-foreground/90", className)} {...props} />;
}

/** Stacks a Label above a control with consistent spacing. */
export function Field({
  label,
  htmlFor,
  hint,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/**
 * Usage:
 * ```tsx
 * import { Mail } from "@/components/ui/hugeicons";
 * import { Field, Input } from "@/components/ui/input";
 *
 * <Field label="شماره موبایل" htmlFor="phone" hint="۱۱ رقم، با ۰۹ شروع شود.">
 *   <Input
 *     id="phone"
 *     dir="ltr"
 *     inputMode="tel"
 *     autoComplete="tel"
 *     placeholder="۰۹۱۲۱۲۳۴۵۶۷"
 *     startAddon="+۹۸"
 *   />
 * </Field>
 *
 * <Field label="ایمیل" htmlFor="email">
 *   <Input
 *     id="email"
 *     dir="ltr"
 *     type="email"
 *     autoComplete="email"
 *     placeholder="you@example.com"
 *     endAddon={<Mail aria-hidden="true" />}
 *     error="ایمیل را درست وارد کن؛ مثل sara@example.com."
 *   />
 * </Field>
 * ```
 */
