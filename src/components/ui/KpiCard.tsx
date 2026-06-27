import type { ReactNode } from 'react';
import { Card } from './Card';

export type KpiTone = 'default' | 'teal' | 'rose' | 'gold' | 'navy' | 'role';

const TONE_COLOR: Record<KpiTone, string> = {
  default: 'var(--text-primary)',
  teal: 'var(--teal)',
  rose: 'var(--rose)',
  gold: 'var(--gold)',
  navy: 'var(--accent)',
  role: 'var(--role)',
};

export interface KpiCardProps {
  label: ReactNode;
  value: ReactNode;
  /** Small caption next to the value (e.g. a unit like "MAD"). */
  sub?: ReactNode;
  tone?: KpiTone;
  /** Trend text shown under the value (e.g. "+12,4%"). */
  delta?: ReactNode;
  deltaTone?: 'teal' | 'rose' | 'muted';
  deltaIcon?: ReactNode;
  /** Right-aligned mini chart (use the <Sparkline /> component). */
  sparkline?: ReactNode;
  /** Shimmer while the value is loading. */
  loading?: boolean;
}

/**
 * KPI stat card — same layout as the SKOLIA prototype (ui.jsx `KPI`):
 * label · big tabular value + sub + sparkline · delta row.
 */
export function KpiCard({
  label, value, sub, tone = 'default', delta, deltaTone = 'teal', deltaIcon, sparkline, loading = false,
}: KpiCardProps) {
  const color = TONE_COLOR[tone];
  const deltaColor = deltaTone === 'teal' ? 'var(--teal)' : deltaTone === 'rose' ? 'var(--rose)' : 'var(--text-muted)';
  return (
    <Card className="p-6">
      <div className="t-text-3 text-[12px] font-medium">{label}</div>

      <div className="mt-3 flex items-end justify-between gap-4">
        <div className="flex items-baseline gap-1.5">
          {loading ? (
            <span className="h-6 w-16 animate-pulse rounded" style={{ background: 'var(--active)' }} />
          ) : (
            <div className="num text-[26px] leading-none font-semibold" style={{ color }}>{value}</div>
          )}
          {sub && !loading && <div className="t-text-3 num text-[12px]">{sub}</div>}
        </div>
        {!loading && sparkline}
      </div>

      {delta && !loading && (
        <div className="mt-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[12px] font-medium" style={{ color: deltaColor }}>
            {deltaIcon}
            {delta}
          </span>
        </div>
      )}
    </Card>
  );
}

/** Responsive KPI row wrapper. */
export function KpiGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 ${className}`}>{children}</div>;
}
