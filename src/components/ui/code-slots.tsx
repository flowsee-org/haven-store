'use client';

import React from 'react';

/**
 * CodeSlots — یک ورودی کد یک‌بارمصرف پیامکی (OTP) کاملاً خودبسنده.
 *
 * - بدون هیچ وابستگی بیرون از React؛ استایل‌ها یک‌بار در <head> تزریق می‌شوند.
 * - روشن‌محور و RTL-native (اولین خانه از راست پر می‌شود؛ dir قابل تغییر است).
 * - ورودی واقعی یک <input> نامرئی روی خانه‌هاست تا autofill پیامکی iOS،
 *   paste، صفحه‌کلید عددی و PageReaderها درست کار کنند.
 * - انیمیشن‌های فنری برای ورود رقم، تکان خطا، تأیید موفقیت و نوار بررسی؛
 *   با prefers-reduced-motion کاملاً خاموش می‌شوند.
 *
 * نمونهٔ استفاده:
 *
 *   const [code, setCode] = useState('');
 *   const [status, setStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>('idle');
 *
 *   <CodeSlots
 *     value={code}
 *     onChange={setCode}
 *     status={status}
 *     onComplete={async (value) => {
 *       setStatus('verifying');
 *       const ok = await verifyOtp(value);
 *       setStatus(ok ? 'success' : 'error');
 *     }}
 *     error="کد واردشده درست نیست. دوباره تلاش کن."
 *   />
 */

export type CodeSlotsStatus = 'idle' | 'verifying' | 'success' | 'error';

export interface CodeSlotsProps {
  /** تعداد خانه‌ها. پیش‌فرض ۶. */
  length?: number;
  /** مقدار کنترل‌شده (فقط ارقام لاتین ۰-۹). */
  value?: string;
  defaultValue?: string;
  /** با هر تغییر، مقدار پاک‌سازی‌شده (فقط ارقام) را برمی‌گرداند. */
  onChange?: (value: string) => void;
  /** وقتی طول کد کامل شد یک‌بار صدا زده می‌شود (اگر autoSubmit روشن باشد). */
  onComplete?: (value: string) => void;
  /** وضعیت بیرونی برای نمایش حالت‌های بررسی/موفقیت/خطا. */
  status?: CodeSlotsStatus;
  /** میان‌بر برای status="error". */
  invalid?: boolean;
  /** متن خطا زیر خانه‌ها. */
  error?: string;
  /** راهنمای پیش‌فرض زیر خانه‌ها (حالت آماده). */
  hint?: string;
  disabled?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  /** فراخوانی خودکار onComplete با کامل‌شدن کد. پیش‌فرض true. */
  autoSubmit?: boolean;
  /** پس از هر N خانه یک خط جداکننده با فاصلهٔ بیشتر می‌گذارد. ۰ = خاموش. پیش‌فرض ۳. */
  groupSize?: number;
  size?: 'sm' | 'md' | 'lg';
  dir?: 'rtl' | 'ltr';
  /** رنگ تأکیدی؛ پیش‌فرض زرشکی هاون. */
  accent?: string;
  /** نمایش ارقام فارسی در خانه‌ها (مقدار خروجی همیشه لاتین است). پیش‌فرض true. */
  persianDigits?: boolean;
  name?: string;
  inputId?: string;
  label?: string;
  className?: string;
  style?: React.CSSProperties;
  onFocus?: React.FocusEventHandler<HTMLInputElement>;
  onBlur?: React.FocusEventHandler<HTMLInputElement>;
  onPaste?: React.ClipboardEventHandler<HTMLInputElement>;
}

const STYLE_ID = 'code-slots-styles';
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

const CODE_SLOTS_CSS = `
.cs-root {
  --cs-accent: #7a1b2e;
  --cs-ink: #1b1714;
  --cs-muted: #857c73;
  --cs-line: #e6dfd7;
  --cs-line-strong: #d3cabf;
  --cs-surface: #ffffff;
  --cs-surface-2: #fbf9f6;
  --cs-danger: #b83a2f;
  --cs-success: #0e7a52;
  --cs-radius: 16px;
  --cs-slot-max: 58px;
  --cs-font: 26px;
  --cs-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --cs-ease: cubic-bezier(0.22, 0.75, 0.25, 1);
  color-scheme: light;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  max-width: 420px;
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
}
.cs-root[data-size='sm'] {
  --cs-slot-max: 46px;
  --cs-font: 20px;
  --cs-radius: 12px;
  max-width: 340px;
}
.cs-root[data-size='lg'] {
  --cs-slot-max: 68px;
  --cs-font: 32px;
  --cs-radius: 19px;
  max-width: 470px;
}
.cs-field {
  position: relative;
}
.cs-row {
  display: flex;
  align-items: stretch;
  justify-content: center;
  gap: clamp(6px, 1.6vw, 10px);
}
.cs-row[data-shaking='true'] {
  animation: cs-shake 0.46s var(--cs-ease);
}
.cs-divider {
  flex: 0 1 12px;
  min-width: 5px;
  align-self: center;
  height: 2px;
  border-radius: 999px;
  background: var(--cs-line-strong);
  opacity: 0.7;
}
.cs-slot {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1 1 0;
  min-width: 0;
  max-width: var(--cs-slot-max);
  aspect-ratio: 1 / 1.16;
  border-radius: var(--cs-radius);
  border: 1px solid var(--cs-line);
  background: linear-gradient(180deg, var(--cs-surface) 0%, var(--cs-surface-2) 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9), 0 1px 2px rgba(27, 23, 20, 0.05);
  color: var(--cs-ink);
  font-size: var(--cs-font);
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  transition:
    transform 0.42s var(--cs-spring),
    border-color 0.25s var(--cs-ease),
    box-shadow 0.35s var(--cs-ease),
    background-color 0.25s var(--cs-ease),
    color 0.2s var(--cs-ease);
  will-change: transform;
  user-select: none;
  -webkit-user-select: none;
}
.cs-slot[data-filled='true'] {
  border-color: var(--cs-line-strong);
  background: var(--cs-surface);
}
.cs-slot[data-active='true'] {
  border-color: color-mix(in srgb, var(--cs-accent) 72%, #fff);
  background: var(--cs-surface);
  transform: translateY(-3px) scale(1.035);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--cs-accent) 12%, transparent),
    0 14px 26px -12px color-mix(in srgb, var(--cs-accent) 55%, transparent),
    inset 0 1px 0 #fff;
}
.cs-root[data-status='error'] .cs-slot {
  border-color: color-mix(in srgb, var(--cs-danger) 45%, #fff);
  background: color-mix(in srgb, var(--cs-danger) 5%, #fff);
  color: var(--cs-danger);
}
.cs-root[data-status='error'] .cs-slot[data-active='true'] {
  border-color: color-mix(in srgb, var(--cs-danger) 70%, #fff);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--cs-danger) 12%, transparent),
    0 14px 26px -12px color-mix(in srgb, var(--cs-danger) 45%, transparent),
    inset 0 1px 0 #fff;
}
.cs-root[data-status='success'] .cs-slot {
  border-color: color-mix(in srgb, var(--cs-success) 42%, #fff);
  background: color-mix(in srgb, var(--cs-success) 7%, #fff);
  color: var(--cs-success);
  animation: cs-approve 0.55s var(--cs-spring) both;
  animation-delay: calc(var(--cs-i, 0) * 38ms);
}
.cs-root[data-status='verifying'] .cs-slot {
  border-color: var(--cs-line-strong);
  opacity: 0.82;
}
.cs-root[data-disabled='true'] .cs-slot {
  opacity: 0.55;
}
.cs-digit {
  display: inline-block;
  animation: cs-digit-in 0.4s var(--cs-spring) both;
}
.cs-caret {
  display: block;
  width: 2px;
  height: 44%;
  border-radius: 2px;
  background: var(--cs-accent);
  animation: cs-blink 0.9s var(--cs-ease) infinite alternate;
}
.cs-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: 0;
  opacity: 0;
  background: transparent;
  color: transparent;
  caret-color: transparent;
  font-size: 16px;
  cursor: text;
  outline: none;
  appearance: none;
  -webkit-appearance: none;
  z-index: 2;
}
.cs-root[data-disabled='true'] .cs-input {
  cursor: default;
}
.cs-progress {
  position: relative;
  height: 3px;
  border-radius: 999px;
  overflow: hidden;
  background: color-mix(in srgb, var(--cs-accent) 9%, transparent);
  opacity: 0;
  transition: opacity 0.3s var(--cs-ease);
}
.cs-root[data-status='verifying'] .cs-progress {
  opacity: 1;
}
.cs-progress::after {
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: 42%;
  border-radius: inherit;
  background: linear-gradient(90deg, transparent, var(--cs-accent), transparent);
  animation: cs-sweep 1.1s var(--cs-ease) infinite;
}
.cs-foot {
  min-height: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--cs-muted);
  text-align: center;
}
.cs-foot[data-tone='error'] {
  color: var(--cs-danger);
}
.cs-foot[data-tone='success'] {
  color: var(--cs-success);
}
.cs-foot-inner {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  animation: cs-foot-in 0.32s var(--cs-ease) both;
}
.cs-foot svg {
  flex: none;
}
.cs-spinner {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 2px solid color-mix(in srgb, var(--cs-accent) 22%, transparent);
  border-top-color: var(--cs-accent);
  animation: cs-spin 0.7s linear infinite;
}
@keyframes cs-digit-in {
  from { opacity: 0; transform: translateY(36%) scale(0.55); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes cs-blink {
  from { opacity: 1; }
  to { opacity: 0.15; }
}
@keyframes cs-shake {
  0%, 100% { transform: translateX(0); }
  12% { transform: translateX(-7px); }
  26% { transform: translateX(6px); }
  40% { transform: translateX(-5px); }
  54% { transform: translateX(4px); }
  68% { transform: translateX(-2.5px); }
  82% { transform: translateX(1.5px); }
}
@keyframes cs-approve {
  0% { transform: scale(1); }
  45% { transform: scale(1.06) translateY(-2px); }
  100% { transform: scale(1); }
}
@keyframes cs-foot-in {
  from { opacity: 0; transform: translateY(5px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes cs-spin {
  to { transform: rotate(360deg); }
}
@keyframes cs-sweep {
  0% { transform: translateX(160%); }
  100% { transform: translateX(-260%); }
}
@media (prefers-reduced-motion: reduce) {
  .cs-slot,
  .cs-digit,
  .cs-foot-inner,
  .cs-row {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
  .cs-caret {
    animation: none !important;
    opacity: 1;
  }
  .cs-progress::after {
    animation: none !important;
    width: 100%;
    background: color-mix(in srgb, var(--cs-accent) 35%, transparent);
  }
  .cs-spinner {
    animation-duration: 1.6s;
  }
}
`;

let stylesInjected = false;

function injectStyles(): void {
  if (stylesInjected || typeof document === 'undefined') return;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CODE_SLOTS_CSS;
    document.head.appendChild(style);
  }
  stylesInjected = true;
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

/** ارقام فارسی/عربی را به لاتین تبدیل و بقیهٔ نویسه‌ها را حذف می‌کند. */
function normalizeDigits(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 48 && code <= 57) {
      out += raw[i];
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      out += String.fromCharCode(48 + code - 0x06f0);
    } else if (code >= 0x0660 && code <= 0x0669) {
      out += String.fromCharCode(48 + code - 0x0660);
    }
  }
  return out;
}

function displayDigit(digit: string, persian: boolean): string {
  if (!persian) return digit;
  const index = digit.charCodeAt(0) - 48;
  return index >= 0 && index <= 9 ? FA_DIGITS[index] : digit;
}

function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.6" opacity="0.35" />
      <path
        d="M8.2 12.4l2.6 2.6 5-5.4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="1.6" opacity="0.35" />
      <path d="M12 7.6v5.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="16.4" r="1.1" fill="currentColor" />
    </svg>
  );
}

export function CodeSlots({
  length = 6,
  value,
  defaultValue = '',
  onChange,
  onComplete,
  status,
  invalid = false,
  error,
  hint,
  disabled = false,
  readOnly = false,
  autoFocus = false,
  autoSubmit = true,
  groupSize = 3,
  size = 'md',
  dir = 'rtl',
  accent,
  persianDigits = true,
  name,
  inputId,
  label,
  className,
  style,
  onFocus,
  onBlur,
  onPaste,
}: CodeSlotsProps) {
  const count = Math.min(12, Math.max(1, Math.floor(length) || 6));
  const group = Math.max(0, Math.trunc(groupSize) || 0);

  const isControlled = value !== undefined;
  const [innerValue, setInnerValue] = React.useState(() =>
    normalizeDigits(defaultValue).slice(0, count),
  );
  const code = (isControlled ? normalizeDigits(value ?? '') : innerValue).slice(0, count);

  const inputRef = React.useRef<HTMLInputElement>(null);
  const lastCompleted = React.useRef<string | null>(null);
  const prevStatus = React.useRef<CodeSlotsStatus | null>(null);
  const [focused, setFocused] = React.useState(false);
  const [shaking, setShaking] = React.useState(false);

  const computedStatus: CodeSlotsStatus =
    status && status !== 'idle' ? status : invalid || error ? 'error' : 'idle';
  const locked = disabled || readOnly || computedStatus === 'verifying' || computedStatus === 'success';

  useIsoLayoutEffect(() => {
    injectStyles();
  }, []);

  React.useEffect(() => {
    if (code.length < count) lastCompleted.current = null;
  }, [code, count]);

  React.useEffect(() => {
    if (computedStatus === 'error' && prevStatus.current !== 'error') {
      setShaking(true);
    } else if (computedStatus !== 'error') {
      setShaking(false);
    }
    prevStatus.current = computedStatus;
  }, [computedStatus]);

  React.useEffect(() => {
    if (autoFocus && inputRef.current && !locked) inputRef.current.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pinCaretToEnd = React.useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const end = el.value.length;
    if (el.selectionStart !== end || el.selectionEnd !== end) {
      try {
        el.setSelectionRange(end, end);
      } catch {
        /* type="text" always supports selection ranges */
      }
    }
  }, []);

  const commit = React.useCallback(
    (nextRaw: string) => {
      const next = nextRaw.slice(0, count);
      if (next === code) return;
      if (!isControlled) setInnerValue(next);
      onChange?.(next);
      if (autoSubmit && next.length === count && lastCompleted.current !== next) {
        lastCompleted.current = next;
        onComplete?.(next);
      }
    },
    [autoSubmit, code, count, isControlled, onChange, onComplete],
  );

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = normalizeDigits(event.target.value).slice(0, count);
    if (next === code) {
      // نویسه‌های نادیده‌گرفته‌شده را از DOM هم پاک کن تا مقدار واقعی input هم‌گام بماند.
      event.target.value = code;
      return;
    }
    commit(next);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (locked) return;
    if (event.key === 'Backspace' && !event.metaKey && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      commit(code.slice(0, -1));
      pinCaretToEnd();
    }
  };

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    pinCaretToEnd();
    onFocus?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    onBlur?.(event);
  };

  const isFull = code.length >= count;
  const activeIndex = focused && !locked ? Math.min(code.length, count - 1) : -1;
  const showCaret = focused && !locked && !isFull && activeIndex === code.length;

  const uid = React.useId();
  const messageId = `${uid}-msg`;
  const resolvedInputId = inputId ?? `${uid}-input`;

  let tone: 'muted' | 'error' | 'success' = 'muted';
  let footContent: React.ReactNode = null;
  if (computedStatus === 'verifying') {
    footContent = (
      <>
        <span className="cs-spinner" aria-hidden="true" />
        در حال بررسی کد…
      </>
    );
  } else if (computedStatus === 'success') {
    tone = 'success';
    footContent = (
      <>
        <CheckIcon />
        کد تأیید شد
      </>
    );
  } else if (computedStatus === 'error') {
    tone = 'error';
    footContent = (
      <>
        <AlertIcon />
        {error || 'کد واردشده درست نیست'}
      </>
    );
  } else if (hint) {
    footContent = hint;
  }

  const rootStyle = accent
    ? ({ ...style, '--cs-accent': accent } as React.CSSProperties)
    : style;

  return (
    <div
      className={['cs-root', className].filter(Boolean).join(' ')}
      data-status={computedStatus}
      data-size={size}
      data-disabled={disabled ? 'true' : 'false'}
      dir={dir}
      style={rootStyle}
      aria-busy={computedStatus === 'verifying' || undefined}
    >
      <div className="cs-field">
        <div
          className="cs-row"
          data-shaking={shaking ? 'true' : 'false'}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setShaking(false);
          }}
        >
          {Array.from({ length: count }, (_, index) => {
            const digit = code[index];
            const filled = digit !== undefined;
            const isActive = index === activeIndex;
            const showDivider = group > 0 && index > 0 && index % group === 0;
            return (
              <React.Fragment key={index}>
                {showDivider && <span className="cs-divider" aria-hidden="true" />}
                <div
                  className="cs-slot"
                  data-filled={filled ? 'true' : 'false'}
                  data-active={isActive ? 'true' : 'false'}
                  style={{ '--cs-i': index } as React.CSSProperties}
                  aria-hidden="true"
                >
                  {filled ? (
                    <span className="cs-digit" key={digit}>
                      {displayDigit(digit, persianDigits)}
                    </span>
                  ) : isActive && showCaret ? (
                    <span className="cs-caret" />
                  ) : null}
                </div>
              </React.Fragment>
            );
          })}
        </div>

        <input
          ref={inputRef}
          id={resolvedInputId}
          className="cs-input"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="one-time-code"
          enterKeyHint="done"
          name={name}
          value={code}
          disabled={disabled}
          readOnly={locked}
          aria-label={label ?? 'کد یک‌بارمصرف'}
          aria-invalid={computedStatus === 'error' || undefined}
          aria-describedby={footContent ? messageId : undefined}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onClick={pinCaretToEnd}
          onSelect={pinCaretToEnd}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onPaste={onPaste}
        />
      </div>

      <div className="cs-progress" aria-hidden="true" />

      <div className="cs-foot" id={messageId} data-tone={tone} role="status" aria-live="polite">
        {footContent ? (
          <span
            className="cs-foot-inner"
            key={`${computedStatus}:${typeof footContent === 'string' ? footContent : ''}`}
          >
            {footContent}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default CodeSlots;
