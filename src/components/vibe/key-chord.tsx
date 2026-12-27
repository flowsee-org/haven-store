'use client';

import React from 'react';

/**
 * KeyChord — کیبورد دوکلیدی لمسی برای ترکیب ⌘ + K.
 *
 * - فشردن هر کلید (روی صفحه یا روی کیبورد واقعی) آن را فیزیکی پایین می‌برد.
 * - فشردن هر دو کلید، به هر ترتیب، یک قرص فرمان (command pill) را با حرکت فنری بیرون می‌دهد.
 *   - با کیبورد واقعی: ⌘/Ctrl + K (به هر ترتیب، حتی اول K بعد ⌘).
 *   - با لمس/ماوس: یک کلید را نگه دار و دیگری را بزن، یا اول یکی و بعد سریع دیگری را
 *     لمس کن (حالت «مسلح» تا latchMs منتظر می‌ماند).
 * - بدون هیچ وابستگی بیرون از React؛ استایل‌ها یک‌بار در <head> تزریق می‌شوند.
 * - روشن‌محور، احترام به prefers-reduced-motion و قابل استفاده با صفحه‌خوان.
 *
 * نمونهٔ استفاده:
 *
 *   <KeyChord
 *     pillLabel="پالت فرمان"
 *     onChord={() => setPaletteOpen(true)}
 *   />
 */

export interface KeyChordLabels {
  /** متن راهنمای حالت آماده. */
  idle?: React.ReactNode;
  /** راهنما وقتی ⌘ پایین است یا همین حالا رها شده و منتظر K است. */
  pressK?: React.ReactNode;
  /** راهنما وقتی K پایین است یا همین حالا رها شده و منتظر ⌘ است. */
  pressMod?: React.ReactNode;
  /** برچسب دسترس‌پذیری کلید ⌘. */
  mod?: string;
  /** برچسب دسترس‌پذیری کلید K. */
  k?: string;
}

export interface KeyChordProps {
  /** وقتی هر دو کلید هم‌زمان پایین باشند یک‌بار صدا زده می‌شود. */
  onChord?: () => void;
  /** متن قرص فرمانی که با کامل‌شدن ترکیب ظاهر می‌شود. */
  pillLabel?: React.ReactNode;
  /** متن‌های قابل‌جای‌گذاری رابط. */
  labels?: KeyChordLabels;
  /** رنگ تأکیدی؛ پیش‌فرض زرشکی هاون. */
  accent?: string;
  disabled?: boolean;
  /** گوش‌دادن به کیبورد واقعی (Meta/Ctrl + K). پیش‌فرض true. */
  keyboard?: boolean;
  /** جلوگیری از رفتار پیش‌فرض مرورگر برای ⌘/Ctrl+K. پیش‌فرض true. */
  preventDefault?: boolean;
  /** مدت باقی‌ماندن کلیدِ رهاشده برای تکمیل ترکیب با لمس بعدی (میلی‌ثانیه). */
  latchMs?: number;
  /** کمینهٔ مدت نمایش قرص فرمان حتی پس از رهاکردن سریع (میلی‌ثانیه). */
  minOpenMs?: number;
  dir?: 'rtl' | 'ltr';
  className?: string;
  style?: React.CSSProperties;
}

type KeyId = 'mod' | 'k';

const STYLE_ID = 'key-chord-styles';

const KEY_CHORD_CSS = `
.kc-root {
  --kc-accent: #7a1b2e;
  --kc-ink: #1b1714;
  --kc-muted: #857c73;
  --kc-key-h: clamp(68px, 20vw, 86px);
  --kc-radius: clamp(14px, 4.4vw, 19px);
  --kc-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
  --kc-ease: cubic-bezier(0.22, 0.75, 0.25, 1);
  color-scheme: light;
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 4px 6px 8px;
  font-family: inherit;
  -webkit-tap-highlight-color: transparent;
  -webkit-user-select: none;
  user-select: none;
}
.kc-root[data-disabled='true'] {
  opacity: 0.55;
}
.kc-root[data-disabled='true'] .kc-key {
  cursor: default;
}

.kc-slot {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 48px;
  pointer-events: none;
}

.kc-pill-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  transform-origin: 50% 100%;
  animation: kc-pill-in 480ms var(--kc-spring) both;
}
.kc-pill-wrap[data-leaving='true'] {
  animation: kc-pill-out 190ms var(--kc-ease) both;
}
.kc-pill-ring {
  position: absolute;
  inset: -1px;
  border-radius: 999px;
  border: 1.5px solid var(--kc-accent);
  opacity: 0;
  pointer-events: none;
  animation: kc-ring 640ms var(--kc-ease) 40ms both;
}
.kc-pill-wrap[data-leaving='true'] .kc-pill-ring {
  animation: none;
  opacity: 0;
}
.kc-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 42px;
  max-width: 100%;
  padding: 0 18px;
  border-radius: 999px;
  background:
    radial-gradient(120% 140% at 20% 0%, rgba(255, 255, 255, 0.16), transparent 55%),
    var(--kc-ink);
  color: #fffaf3;
  font-size: 14px;
  font-weight: 650;
  line-height: 1;
  letter-spacing: 0.005em;
  white-space: nowrap;
  overflow: hidden;
  box-shadow:
    0 16px 30px -12px rgba(38, 24, 10, 0.55),
    0 4px 10px rgba(38, 24, 10, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    inset 0 -1px 0 rgba(0, 0, 0, 0.35);
}
.kc-pill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 25%, rgba(255, 255, 255, 0.22) 48%, transparent 72%);
  transform: translateX(-130%);
  pointer-events: none;
  animation: kc-sheen 700ms var(--kc-ease) 140ms both;
}
.kc-pill-wrap[data-leaving='true'] .kc-pill::after {
  animation: none;
  opacity: 0;
}
.kc-pill-icon {
  display: inline-flex;
  flex: none;
  color: #fff;
  opacity: 0.92;
}
.kc-pill-label {
  display: inline-block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.kc-keys {
  direction: ltr;
  display: flex;
  align-items: center;
  gap: clamp(10px, 3.2vw, 16px);
  padding: 4px 2px 10px;
}

.kc-plus {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  color: var(--kc-muted);
  transform: scale(1);
  transition: color 150ms ease, transform 320ms var(--kc-spring), opacity 180ms ease;
}
.kc-root[data-state='active'] .kc-plus,
.kc-root[data-state='open'] .kc-plus {
  color: var(--kc-accent);
  transform: scale(1.2);
}
.kc-root[data-state='open'] .kc-plus {
  transform: scale(1.32);
  opacity: 0.9;
}

.kc-key {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: var(--kc-key-h);
  width: var(--kc-key-h);
  margin: 0;
  padding: 0;
  border: 1px solid #ddd4c7;
  border-radius: var(--kc-radius);
  background: linear-gradient(180deg, #ffffff 0%, #f7f3ed 56%, #efe8de 100%);
  color: var(--kc-ink);
  font: inherit;
  cursor: pointer;
  touch-action: none;
  -webkit-touch-callout: none;
  -webkit-appearance: none;
  appearance: none;
  transform: translateY(0);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.95),
    inset 0 -6px 10px rgba(108, 80, 45, 0.08),
    0 1px 0 #e0d7cb,
    0 5px 0 #c9bdac,
    0 12px 20px -8px rgba(45, 30, 14, 0.45),
    0 2px 4px rgba(45, 30, 14, 0.1);
  transition:
    transform 280ms var(--kc-spring),
    box-shadow 280ms var(--kc-ease),
    border-color 140ms ease,
    filter 140ms ease;
}
.kc-key--mod {
  width: calc(var(--kc-key-h) * 1.14);
}
.kc-key:focus-visible {
  outline: 2px solid var(--kc-accent);
  outline-offset: 5px;
}
.kc-key::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: calc(var(--kc-radius) + 6px);
  border: 1.5px solid var(--kc-accent);
  opacity: 0;
  transform: scale(0.94);
  pointer-events: none;
  transition: opacity 160ms ease, transform 320ms var(--kc-spring);
}
.kc-key[data-armed='true']::after {
  animation: kc-arm 1.15s var(--kc-ease) infinite;
}
.kc-key[data-pressed='true'] {
  transform: translateY(5px);
  border-color: #d2c7b7;
  filter: brightness(0.975);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.75),
    inset 0 3px 8px rgba(84, 58, 28, 0.18),
    0 0 0 #e0d7cb,
    0 1px 0 #c9bdac,
    0 4px 8px -4px rgba(45, 30, 14, 0.5),
    0 1px 2px rgba(45, 30, 14, 0.12);
  transition:
    transform 70ms var(--kc-ease),
    box-shadow 70ms var(--kc-ease),
    border-color 70ms ease,
    filter 70ms ease;
}
@media (hover: hover) and (pointer: fine) {
  .kc-key:hover:not([data-pressed='true']) {
    border-color: #d6cbbc;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.95),
      inset 0 -6px 10px rgba(108, 80, 45, 0.07),
      0 1px 0 #e0d7cb,
      0 5px 0 #c9bdac,
      0 14px 22px -8px rgba(45, 30, 14, 0.48),
      0 2px 4px rgba(45, 30, 14, 0.1);
  }
}

.kc-glyph {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: currentColor;
  transform: translateY(-1px);
  pointer-events: none;
  transition: color 140ms ease, transform 280ms var(--kc-spring);
}
.kc-glyph--mod svg {
  display: block;
  width: calc(var(--kc-key-h) * 0.36);
  height: calc(var(--kc-key-h) * 0.36);
}
.kc-glyph--k {
  font-family: ui-sans-serif, -apple-system, 'SF Pro Display', 'Segoe UI', Roboto, Arial, sans-serif;
  font-size: calc(var(--kc-key-h) * 0.36);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.01em;
}
.kc-key[data-pressed='true'] .kc-glyph {
  transform: translateY(0);
  transition-duration: 70ms;
}
.kc-root[data-open='true'] .kc-glyph {
  color: var(--kc-accent);
}

.kc-hint {
  min-height: 18px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 18px;
  letter-spacing: 0.005em;
  color: var(--kc-muted);
  text-align: center;
  white-space: nowrap;
  transition: opacity 160ms ease;
}
.kc-hint[data-dim='true'] {
  opacity: 0;
}

@keyframes kc-pill-in {
  0% {
    opacity: 0;
    transform: translateY(16px) scale(0.55);
  }
  35% {
    opacity: 1;
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
@keyframes kc-pill-out {
  0% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateY(9px) scale(0.72);
  }
}
@keyframes kc-ring {
  0% {
    opacity: 0.5;
    transform: scale(0.82);
  }
  100% {
    opacity: 0;
    transform: scale(1.22);
  }
}
@keyframes kc-sheen {
  0% {
    transform: translateX(-130%);
  }
  100% {
    transform: translateX(130%);
  }
}
@keyframes kc-arm {
  0%, 100% {
    opacity: 0.55;
    transform: scale(1);
  }
  50% {
    opacity: 0.2;
    transform: scale(1.015);
  }
}

@media (prefers-reduced-motion: reduce) {
  .kc-key,
  .kc-pill-wrap,
  .kc-pill,
  .kc-pill::after,
  .kc-pill-ring,
  .kc-plus,
  .kc-glyph,
  .kc-hint {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .kc-key[data-armed='true']::after {
    animation: none;
    opacity: 0.8;
    transform: scale(1);
  }
}
`;

let stylesInjected = false;

function injectStyles(): void {
  if (stylesInjected || typeof document === 'undefined') return;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = KEY_CHORD_CSS;
    document.head.appendChild(style);
  }
  stylesInjected = true;
}

function CommandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function isModifierKey(key: string): boolean {
  return key === 'Meta' || key === 'Control' || key === 'OS';
}

function isKKey(key: string): boolean {
  return key === 'k' || key === 'K';
}

function isEditableTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName.toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

export function KeyChord({
  onChord,
  pillLabel = 'پالت فرمان',
  labels,
  accent,
  disabled = false,
  keyboard = true,
  preventDefault = true,
  latchMs = 1100,
  minOpenMs = 650,
  dir = 'rtl',
  className,
  style,
}: KeyChordProps) {
  const reactId = React.useId();
  const hintId = `kc-hint-${reactId.replace(/:/g, '')}`;

  const [heldMod, setHeldMod] = React.useState(false);
  const [heldK, setHeldK] = React.useState(false);
  const [armed, setArmed] = React.useState<KeyId | null>(null);
  const [open, setOpen] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);

  const sourcesRef = React.useRef<Record<KeyId, Set<string | number>>>({
    mod: new Set(),
    k: new Set(),
  });
  const pointerKeysRef = React.useRef<Map<number, KeyId>>(new Map());
  const armedRef = React.useRef<KeyId | null>(null);
  const armTimerRef = React.useRef<number | null>(null);
  const openRef = React.useRef(false);
  const openedAtRef = React.useRef(0);
  const closeTimerRef = React.useRef<number | null>(null);
  const leaveTimerRef = React.useRef<number | null>(null);
  const suppressArmRef = React.useRef(false);

  const onChordRef = React.useRef(onChord);
  onChordRef.current = onChord;
  const disabledRef = React.useRef(disabled);
  disabledRef.current = disabled;
  const preventRef = React.useRef(preventDefault);
  preventRef.current = preventDefault;
  const latchRef = React.useRef(latchMs);
  latchRef.current = latchMs;
  const minOpenRef = React.useRef(minOpenMs);
  minOpenRef.current = minOpenMs;

  const clearArmTimer = React.useCallback(() => {
    if (armTimerRef.current !== null) {
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = null;
    }
  }, []);

  const clearCloseTimer = React.useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const clearLeaveTimer = React.useCallback(() => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  }, []);

  const sync = React.useCallback(() => {
    setHeldMod(sourcesRef.current.mod.size > 0);
    setHeldK(sourcesRef.current.k.size > 0);
    setArmed(armedRef.current);
    setOpen(openRef.current);
  }, []);

  const startLeave = React.useCallback(() => {
    setLeaving(true);
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      leaveTimerRef.current = null;
      setLeaving(false);
    }, 200);
  }, [clearLeaveTimer]);

  const closeNow = React.useCallback(() => {
    clearCloseTimer();
    if (!openRef.current) return;
    openRef.current = false;
    setOpen(false);
    startLeave();
    sync();
  }, [clearCloseTimer, startLeave, sync]);

  const openChord = React.useCallback(() => {
    if (openRef.current) return;
    openRef.current = true;
    openedAtRef.current = Date.now();
    suppressArmRef.current = true;
    armedRef.current = null;
    clearArmTimer();
    clearCloseTimer();
    clearLeaveTimer();
    setLeaving(false);
    setOpen(true);
    sync();
    onChordRef.current?.();
  }, [clearArmTimer, clearCloseTimer, clearLeaveTimer, sync]);

  const requestClose = React.useCallback(() => {
    if (!openRef.current) return;
    clearCloseTimer();
    const remaining = minOpenRef.current - (Date.now() - openedAtRef.current);
    if (remaining <= 0) {
      closeNow();
      return;
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      if (openRef.current) closeNow();
    }, remaining);
  }, [clearCloseTimer, closeNow]);

  const armKey = React.useCallback(
    (key: KeyId) => {
      armedRef.current = key;
      if (armTimerRef.current !== null) {
        window.clearTimeout(armTimerRef.current);
      }
      armTimerRef.current = window.setTimeout(() => {
        armTimerRef.current = null;
        if (armedRef.current === key) {
          armedRef.current = null;
          sync();
        }
      }, Math.max(300, latchRef.current));
      sync();
    },
    [sync],
  );

  const press = React.useCallback(
    (key: KeyId, token: string | number) => {
      if (disabledRef.current) return;
      const set = sourcesRef.current[key];
      if (set.has(token)) return;
      set.add(token);

      if (openRef.current) {
        clearCloseTimer();
        sync();
        return;
      }

      if (armedRef.current === key) {
        armedRef.current = null;
        clearArmTimer();
      }

      const other: KeyId = key === 'mod' ? 'k' : 'mod';
      const otherHeld = sourcesRef.current[other].size > 0;
      if (otherHeld || armedRef.current === other) {
        openChord();
        return;
      }
      sync();
    },
    [clearArmTimer, clearCloseTimer, openChord, sync],
  );

  const release = React.useCallback(
    (key: KeyId, token: string | number) => {
      const set = sourcesRef.current[key];
      if (!set.delete(token)) return;
      const anyHeld = sourcesRef.current.mod.size > 0 || sourcesRef.current.k.size > 0;

      if (openRef.current) {
        requestClose();
        if (!anyHeld) suppressArmRef.current = false;
        sync();
        return;
      }

      if (!anyHeld && !suppressArmRef.current) {
        armKey(key);
        return;
      }
      if (!anyHeld) suppressArmRef.current = false;
      sync();
    },
    [armKey, requestClose, sync],
  );

  const releaseAll = React.useCallback(() => {
    sourcesRef.current.mod.clear();
    sourcesRef.current.k.clear();
    pointerKeysRef.current.clear();
    clearArmTimer();
    clearCloseTimer();
    armedRef.current = null;
    suppressArmRef.current = false;
    if (openRef.current) {
      openRef.current = false;
      setOpen(false);
      startLeave();
    }
    sync();
  }, [clearArmTimer, clearCloseTimer, startLeave, sync]);

  React.useEffect(() => {
    injectStyles();
    return () => {
      if (armTimerRef.current !== null) window.clearTimeout(armTimerRef.current);
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    const handlePointerEnd = (event: PointerEvent) => {
      const key = pointerKeysRef.current.get(event.pointerId);
      if (key === undefined) return;
      pointerKeysRef.current.delete(event.pointerId);
      release(key, event.pointerId);
    };
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    return () => {
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, [release]);

  React.useEffect(() => {
    if (!keyboard) {
      release('mod', 'kb');
      release('k', 'kb');
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (disabledRef.current) return;

      if (isModifierKey(event.key)) {
        if (!event.repeat) press('mod', 'kb');
        return;
      }

      if (isKKey(event.key)) {
        if (event.metaKey || event.ctrlKey) {
          if (!event.repeat) {
            if (preventRef.current) event.preventDefault();
            // First K then ⌘ also works: make sure the ⌘ keycap is down.
            press('mod', 'kb');
            press('k', 'kb');
          }
        } else if (
          !event.repeat &&
          !event.isComposing &&
          !isEditableTarget(event.target)
        ) {
          press('k', 'kb');
        }
        return;
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (isModifierKey(event.key)) {
        release('mod', 'kb');
      } else if (isKKey(event.key)) {
        release('k', 'kb');
      }
      if (!event.metaKey && !event.ctrlKey) {
        release('mod', 'kb');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [keyboard, press, release]);

  React.useEffect(() => {
    const handleBlur = () => releaseAll();
    const handleVisibility = () => {
      if (document.hidden) releaseAll();
    };
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [releaseAll]);

  React.useEffect(() => {
    if (disabled) releaseAll();
  }, [disabled, releaseAll]);

  const onKeyPointerDown =
    (key: KeyId) => (event: React.PointerEvent<HTMLButtonElement>) => {
      if (disabledRef.current) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (pointerKeysRef.current.has(event.pointerId)) return;
      pointerKeysRef.current.set(event.pointerId, key);
      press(key, event.pointerId);
    };

  const onKeyButtonDown =
    (key: KeyId) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) press(key, 'act');
      }
    };

  const onKeyButtonUp =
    (key: KeyId) => (event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        release(key, 'act');
      }
    };

  const onKeyButtonBlur = (key: KeyId) => () => {
    release(key, 'act');
  };

  const idleHint = labels?.idle ?? '⌘ را نگه دار و K را بزن';
  const pressKHint = labels?.pressK ?? 'حالا K را بزن';
  const pressModHint = labels?.pressMod ?? 'حالا ⌘ را بزن';
  const modAria = labels?.mod ?? 'کلید ⌘';
  const kAria = labels?.k ?? 'کلید K';

  const pressedMod = heldMod || open;
  const pressedK = heldK || open;
  const state = open ? 'open' : heldMod || heldK || armed ? 'active' : 'idle';
  const showPill = open || leaving;

  let hintContent: React.ReactNode = idleHint;
  if (heldMod || armed === 'mod') hintContent = pressKHint;
  else if (heldK || armed === 'k') hintContent = pressModHint;

  const rootStyle = accent
    ? ({ ...style, '--kc-accent': accent } as React.CSSProperties)
    : style;

  return (
    <div
      className={['kc-root', className].filter(Boolean).join(' ')}
      data-open={open ? 'true' : 'false'}
      data-state={state}
      data-disabled={disabled ? 'true' : 'false'}
      dir={dir}
      style={rootStyle}
    >
      <div className="kc-slot" role="status" aria-live="polite" aria-atomic="true">
        {showPill ? (
          <div className="kc-pill-wrap" data-leaving={leaving ? 'true' : 'false'}>
            <span className="kc-pill-ring" aria-hidden="true" />
            <div className="kc-pill">
              <span className="kc-pill-icon" aria-hidden="true">
                <CommandIcon />
              </span>
              <span className="kc-pill-label">{pillLabel}</span>
            </div>
          </div>
        ) : null}
      </div>

      <div className="kc-keys">
        <button
          type="button"
          className="kc-key kc-key--mod"
          data-pressed={pressedMod ? 'true' : 'false'}
          data-armed={armed === 'mod' ? 'true' : 'false'}
          aria-label={modAria}
          aria-pressed={pressedMod}
          aria-describedby={hintId}
          disabled={disabled}
          onPointerDown={onKeyPointerDown('mod')}
          onKeyDown={onKeyButtonDown('mod')}
          onKeyUp={onKeyButtonUp('mod')}
          onBlur={onKeyButtonBlur('mod')}
          onContextMenu={(event) => event.preventDefault()}
        >
          <span className="kc-glyph kc-glyph--mod" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M15 6v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3Z"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </button>

        <span className="kc-plus" aria-hidden="true">
          <PlusIcon />
        </span>

        <button
          type="button"
          className="kc-key kc-key--k"
          data-pressed={pressedK ? 'true' : 'false'}
          data-armed={armed === 'k' ? 'true' : 'false'}
          aria-label={kAria}
          aria-pressed={pressedK}
          aria-describedby={hintId}
          disabled={disabled}
          onPointerDown={onKeyPointerDown('k')}
          onKeyDown={onKeyButtonDown('k')}
          onKeyUp={onKeyButtonUp('k')}
          onBlur={onKeyButtonBlur('k')}
          onContextMenu={(event) => event.preventDefault()}
        >
          <span className="kc-glyph kc-glyph--k" aria-hidden="true">
            K
          </span>
        </button>
      </div>

      <div
        className="kc-hint"
        id={hintId}
        data-dim={open ? 'true' : 'false'}
        aria-hidden={open || undefined}
      >
        {hintContent}
      </div>
    </div>
  );
}

export default KeyChord;
