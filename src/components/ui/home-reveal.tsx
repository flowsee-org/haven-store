'use client';

import type { ReactNode } from 'react';

type HomeRevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: 'div' | 'section';
};

export function HomeReveal({ children, className, as = 'div' }: HomeRevealProps) {
  return as === 'section' ? <section className={className}>{children}</section> : <div className={className}>{children}</div>;
}
