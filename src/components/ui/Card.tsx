import type { HTMLAttributes } from 'react';

/** Theme-aware surface card. */
export function Card({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`t-surface rounded-2xl border t-border ${className}`} {...rest}>
      {children}
    </div>
  );
}
