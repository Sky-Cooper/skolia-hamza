import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Panel } from '../../components/ui';

/** dd/mm/yyyy from an ISO date (— when empty). */
export const fmtDate = (s: string | null | undefined) => {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : s;
};

const MONTHS_FR = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const monthLabel = (m: number) => MONTHS_FR[m - 1] ?? String(m);

export const num = (v: string | number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(Number(v) || 0);

/** Tabular money cell: amount + small currency suffix. */
export function Money({ value, currency = 'MAD', tone, strong }: { value: string | number; currency?: string; tone?: string; strong?: boolean }) {
  return (
    <span className={`num text-[13px] ${strong ? 'font-semibold' : 'font-medium'}`} style={{ color: tone ?? 'var(--text-primary)' }}>
      {num(value)} <span className="t-text-3 text-[11px] font-normal">{currency}</span>
    </span>
  );
}

/** Small square icon action button for grid row actions. */
export function IconBtn({ title, onClick, tone, children }: { title: string; onClick: () => void; tone?: string; children: ReactNode }) {
  return (
    <button type="button" title={title} onClick={(e) => { e.stopPropagation(); onClick(); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition" style={tone ? { color: tone } : undefined}>
      {children}
    </button>
  );
}

/** Full-page form shell with a Retour button and a centered Panel. */
export function FormShell({ title, subtitle, onBack, children, wide }: { title: string; subtitle?: ReactNode; onBack: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div data-route="finance-form" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-5">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 items-center gap-1.5 rounded-xl border t-border px-3 text-[13px] font-medium transition">
          <ChevronLeft size={17} /> Retour
        </button>
      </section>
      <Panel className={`mx-auto ${wide ? 'max-w-3xl' : 'max-w-2xl'}`}>
        <div className="mb-5">
          <h1 className="t-text text-[20px] font-semibold tracking-[-0.01em]">{title}</h1>
          {subtitle && <p className="t-text-3 mt-1 text-[12.5px]">{subtitle}</p>}
        </div>
        {children}
      </Panel>
    </div>
  );
}
