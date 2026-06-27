import type { ReactNode } from 'react';

type Padding = 'none' | 'md' | 'lg';
const PAD: Record<Padding, string> = { none: '', md: 'p-5', lg: 'p-6 sm:p-8' };

interface PanelProps {
  children: ReactNode;
  /** Inner padding. Default `lg`. */
  padding?: Padding;
  className?: string;
}

/**
 * Panel — a reusable white surface card (rounded, bordered, soft shadow) used
 * to frame forms and page sections on the ivory background.
 *
 *   <Panel><EntityForm … /></Panel>
 */
export function Panel({ children, padding = 'lg', className = '' }: PanelProps) {
  return (
    <div
      className={`t-surface rounded-2xl border t-border ${PAD[padding]} ${className}`}
      style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.04)' }}
    >
      {children}
    </div>
  );
}
