import type { ReactNode } from 'react';

export type PillTone = 'slate' | 'gold' | 'teal' | 'rose' | 'navy' | 'role';

const TONES: Record<PillTone, { bg: string; color: string }> = {
  slate: { bg: 'var(--active)', color: 'var(--text-secondary)' },
  gold: { bg: 'var(--gold-soft)', color: 'var(--gold)' },
  teal: { bg: 'var(--teal-soft)', color: 'var(--teal)' },
  rose: { bg: 'var(--rose-soft)', color: 'var(--rose)' },
  navy: { bg: 'var(--accent-soft)', color: 'var(--accent)' },
  role: { bg: 'color-mix(in srgb, var(--role) 14%, transparent)', color: 'var(--role)' },
};

interface PillProps {
  tone?: PillTone;
  dot?: boolean;
  className?: string;
  children: ReactNode;
}

/** Status / tag pill. */
export function Pill({ tone = 'slate', dot = false, className = '', children }: PillProps) {
  const s = TONES[tone];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${className}`}
      style={{ background: s.bg, color: s.color }}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />}
      {children}
    </span>
  );
}
