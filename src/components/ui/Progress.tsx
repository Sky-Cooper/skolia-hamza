export type ProgressTone = 'navy' | 'gold' | 'teal' | 'rose' | 'role';

const COLORS: Record<ProgressTone, string> = {
  navy: 'var(--accent)',
  gold: 'var(--gold)',
  teal: 'var(--teal)',
  rose: 'var(--rose)',
  role: 'var(--role)',
};

interface ProgressProps {
  value?: number;
  tone?: ProgressTone;
  className?: string;
}

/** Thin progress bar. */
export function Progress({ value = 50, tone = 'navy', className = '' }: ProgressProps) {
  return (
    <div
      className={`h-1 w-full overflow-hidden rounded-full ${className}`}
      style={{ background: 'var(--border)' }}
    >
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: COLORS[tone] }}
      />
    </div>
  );
}
