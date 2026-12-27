'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ChevronDown } from '@/components/ui/hugeicons';
import { cn } from '@/lib/utils';

/**
 * Soft expandable card from the VibeKit set: the header is the toggle and the
 * body smoothly reveals or folds with a spring grid-row transition. Collapsed
 * content is marked inert so keyboard focus never lands inside a hidden card.
 */
export function VibeExpandCard({
  id,
  step,
  title,
  summary,
  open,
  onToggle,
  children,
  className,
  tone = 'default',
}: {
  id?: string;
  step?: ReactNode;
  title: string;
  summary?: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
  tone?: 'default' | 'done';
}) {
  const autoId = useId();
  const titleId = `${id ?? autoId}-title`;
  const bodyId = `${id ?? autoId}-body`;
  const innerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    if (open) el.removeAttribute('inert');
    else el.setAttribute('inert', '');
  }, [open]);

  return (
    <section
      id={id}
      className={cn(
        'vk-expand-card',
        open && 'is-open',
        tone === 'done' && 'is-done',
        className,
      )}
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="vk-expand-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        {step !== undefined && step !== null ? (
          <span className="vk-expand-step" aria-hidden="true">
            {step}
          </span>
        ) : null}
        <span className="vk-expand-copy">
          <span className="vk-expand-title" id={titleId}>
            {title}
          </span>
          {summary ? <span className="vk-expand-summary">{summary}</span> : null}
        </span>
        <span className="vk-expand-chevron" aria-hidden="true">
          <ChevronDown size={18} />
        </span>
      </button>

      <div
        id={bodyId}
        className="vk-expand-body"
        role="region"
        aria-labelledby={titleId}
        aria-hidden={!open}
      >
        <div className="vk-expand-inner" ref={innerRef}>
          <div className="vk-expand-content">{children}</div>
        </div>
      </div>
    </section>
  );
}
