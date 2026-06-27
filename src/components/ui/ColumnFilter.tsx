import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Search, ListFilter, X, RotateCcw, Check } from 'lucide-react';
import type { ColumnFilter as ColumnFilterDef } from './DataTable';

export interface ColumnFilterProps {
  /** Header label shown in the trigger and the card title. */
  label: ReactNode;
  filter: ColumnFilterDef;
  /** Current filter values (the page's filter state). */
  filters: Record<string, string>;
  /** Set a single filter param. */
  setFilter: (key: string, value: string) => void;
  /** Default param key for search/select when the filter doesn't declare one. */
  defaultKey: string;
  /** Aligns the popover (and caret) to the trigger; use 'right' for right-aligned columns. */
  align?: 'left' | 'right';
  /** Popover width in px. Default 248. */
  width?: number;
}

const d10 = (s?: string) => (s ? s.slice(0, 10) : '');

/**
 * ColumnFilter — a reusable column-header filter: a small filter icon (with an
 * active dot) that opens a polished popover card in a portal (so it's never
 * clipped). Supports search, select (with option search), date range and number
 * range. Drop it into any header; `GridTable` renders one per filterable column.
 */
export function ColumnFilter({ label, filter: f, filters, setFilter, defaultKey, align = 'left', width = 248 }: ColumnFilterProps) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [optQuery, setOptQuery] = useState('');
  const open = !!rect;
  const right = align === 'right';

  // Keys this filter touches + whether any is set.
  const keys = f.type === 'dateRange' ? [f.keyFrom, f.keyTo] : f.type === 'numberRange' ? [f.keyMin, f.keyMax] : [f.key ?? defaultKey];
  const active = keys.some((k) => !!(filters[k] ?? ''));
  const k0 = keys[0];

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setOptQuery('');
    setRect(open ? null : e.currentTarget.getBoundingClientRect());
  };
  const close = () => setRect(null);
  const reset = () => { keys.forEach((k) => setFilter(k, '')); close(); };

  const inputCls = 't-surface ring-focus h-8 w-full rounded-lg border t-border px-2 text-[12.5px] t-text outline-none focus:border-[var(--role-accent)]';

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        title="Filtrer"
        className="ring-focus relative grid h-5 w-5 shrink-0 place-items-center rounded-md transition"
        style={active || open ? { color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 14%, transparent)' } : { color: 'var(--text-3)' }}
      >
        <ListFilter size={12} />
        {active && <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full" style={{ background: 'var(--role)' }} />}
      </button>

      {open && rect && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={close} />
          <div
            className="t-surface fixed z-[61] overflow-hidden rounded-2xl border t-border normal-case tracking-normal"
            style={{
              ...(right ? { right: Math.max(8, window.innerWidth - rect.right) } : { left: Math.min(rect.left, window.innerWidth - width - 8) }),
              top: rect.bottom + 9, width, boxShadow: '0 22px 55px -16px rgba(10,31,63,0.42), 0 4px 14px -8px rgba(10,31,63,0.25)',
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b t-border px-3.5 py-2.5">
              <span className="t-text flex min-w-0 items-center gap-1.5 text-[12px] font-semibold">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md" style={{ background: 'color-mix(in srgb, var(--role) 14%, transparent)', color: 'var(--role)' }}><ListFilter size={12} /></span>
                <span className="truncate">{label}</span>
              </span>
              <button type="button" onClick={close} className="t-text-3 t-hover ring-focus grid h-5 w-5 shrink-0 place-items-center rounded-md transition hover:t-text"><X size={13} /></button>
            </div>

            {f.type === 'search' ? (
              <div className="p-3">
                <label className="t-surface flex items-center gap-1.5 rounded-xl border t-border px-2.5 py-2 focus-within:border-[var(--role-accent)]">
                  <Search size={13} className="t-text-3 shrink-0" />
                  <input autoFocus value={filters[k0] ?? ''} onChange={(e) => setFilter(k0, e.target.value)} placeholder={f.placeholder ?? 'Rechercher…'}
                    className="t-text placeholder:t-text-3 min-w-0 flex-1 bg-transparent text-[12.5px] outline-none" />
                  {(filters[k0] ?? '') && <button type="button" onClick={() => setFilter(k0, '')} className="t-text-3 shrink-0 hover:t-text"><X size={12} /></button>}
                </label>
              </div>
            ) : f.type === 'select' ? (
              <div className="p-2">
                {f.searchable && f.options.length > 6 && (
                  <label className="t-surface mx-1 mb-1.5 flex items-center gap-1.5 rounded-lg border t-border px-2 py-1.5">
                    <Search size={12} className="t-text-3 shrink-0" />
                    <input autoFocus value={optQuery} onChange={(e) => setOptQuery(e.target.value)} placeholder="Rechercher…"
                      className="t-text placeholder:t-text-3 min-w-0 flex-1 bg-transparent text-[12px] outline-none" />
                  </label>
                )}
                <div className="flex max-h-[224px] flex-col gap-0.5 overflow-y-auto px-1">
                  {[{ value: '', label: f.placeholder ?? 'Tous' }, ...f.options]
                    .filter((o) => !optQuery || o.label.toLowerCase().includes(optQuery.toLowerCase()))
                    .map((o) => {
                      const sel = (filters[k0] ?? '') === o.value;
                      return (
                        <button key={o.value || '__all'} type="button" onClick={() => { setFilter(k0, o.value); close(); }}
                          className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${sel ? '' : 't-hover'}`}
                          style={sel ? { background: 'color-mix(in srgb, var(--role) 12%, transparent)' } : undefined}>
                          <span className="t-text-2 truncate" style={sel ? { color: 'var(--role)', fontWeight: 600 } : undefined}>{o.label}</span>
                          {sel && <Check size={13} className="shrink-0" style={{ color: 'var(--role)' }} />}
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : f.type === 'dateRange' ? (
              <div className="flex flex-col gap-2 p-3">
                <label className="block"><span className="t-text-3 mb-1 block text-[10.5px] font-medium uppercase tracking-wide">Du</span>
                  <input type="date" className={inputCls} value={d10(filters[f.keyFrom])} onChange={(e) => setFilter(f.keyFrom, e.target.value ? (f.datetime ? `${e.target.value}T00:00:00` : e.target.value) : '')} /></label>
                <label className="block"><span className="t-text-3 mb-1 block text-[10.5px] font-medium uppercase tracking-wide">Au</span>
                  <input type="date" className={inputCls} value={d10(filters[f.keyTo])} onChange={(e) => setFilter(f.keyTo, e.target.value ? (f.datetime ? `${e.target.value}T23:59:59` : e.target.value) : '')} /></label>
              </div>
            ) : (
              <div className="flex items-end gap-2 p-3">
                <label className="block flex-1"><span className="t-text-3 mb-1 block text-[10.5px] font-medium uppercase tracking-wide">Min</span>
                  <input type="number" className={inputCls} value={filters[f.keyMin] ?? ''} placeholder={f.placeholder} onChange={(e) => setFilter(f.keyMin, e.target.value)} /></label>
                <span className="t-text-3 pb-1.5 text-[12px]">—</span>
                <label className="block flex-1"><span className="t-text-3 mb-1 block text-[10.5px] font-medium uppercase tracking-wide">Max</span>
                  <input type="number" className={inputCls} value={filters[f.keyMax] ?? ''} placeholder={f.placeholder} onChange={(e) => setFilter(f.keyMax, e.target.value)} /></label>
              </div>
            )}

            {active && (
              <div className="flex items-center justify-between gap-2 border-t t-border px-3.5 py-2" style={{ background: 'color-mix(in srgb, var(--panel) 40%, transparent)' }}>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--role)' }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--role)' }} /> Filtre actif</span>
                <button type="button" onClick={reset} className="t-text-3 ring-focus inline-flex items-center gap-1 rounded-md text-[11.5px] font-medium transition hover:t-text"><RotateCcw size={11} /> Réinitialiser</button>
              </div>
            )}
          </div>

          {/* caret pointing up toward the trigger icon */}
          <div className="t-surface fixed z-[62] h-2.5 w-2.5 rotate-45 border-l border-t t-border"
            style={{ top: rect.bottom + 4, [right ? 'right' : 'left']: right ? Math.max(8, window.innerWidth - rect.right) + 8 : Math.min(rect.left, window.innerWidth - width - 8) + 14 }} />
        </>,
        document.body,
      )}
    </>
  );
}
