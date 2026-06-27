import type { ReactNode } from 'react';

export interface Segment<T extends string> {
  key: T;
  label: ReactNode;
  /** Optional small count shown after the label (e.g. a total). */
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  tabs: Segment<T>[];
  value: T;
  onChange: (key: T) => void;
  className?: string;
}

/**
 * SegmentedControl — a pill-style tab switcher for sectioning one page into
 * sibling views (e.g. Référentiels → Niveaux | Matières). The active segment
 * lifts onto the surface; the track sits on the muted panel color.
 */
export function SegmentedControl<T extends string>({ tabs, value, onChange, className = '' }: SegmentedControlProps<T>) {
  return (
    <div
      className={`inline-flex items-center gap-1 rounded-2xl border t-border p-1 ${className}`}
      style={{ background: 'var(--panel)' }}
      role="tablist"
    >
      {tabs.map((t) => {
        const active = t.key === value;
        return (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(t.key)}
            className="ring-focus flex items-center gap-2 rounded-xl px-4 py-2 text-[13px] font-medium transition-all"
            style={
              active
                ? { background: 'var(--surface)', color: 'var(--text-primary)', boxShadow: '0 1px 2px rgba(0,0,0,0.07)' }
                : { color: 'var(--text-secondary)', background: 'transparent' }
            }
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className="num rounded-full px-1.5 py-0.5 text-[11px] font-semibold"
                style={{ background: active ? 'var(--active)' : 'transparent', color: active ? 'var(--text-secondary)' : 'var(--text-muted)' }}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
