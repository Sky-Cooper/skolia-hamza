import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Search, X, SlidersHorizontal } from 'lucide-react';
import { FormSelect, type FormSelectOption } from './FormSelect';
import { DatePicker } from './DatePicker';

/* ---------------------------------------------------------------------------
   FilterBar — a modern, config-driven filter toolbar.

   • Search box + "primary" quick filters live inline.
   • Everything else folds into a "Filtres" panel.
   • Active filters surface as removable chips.

   It's backend-agnostic: emits a flat `{ paramKey: value }` object you hand
   straight to an API as query params.

     <FilterBar filters={DEFS} value={filters} onChange={setFilters} />
--------------------------------------------------------------------------- */

type Advanced =
  | { type: 'select'; key: string; label: string; options: FormSelectOption[]; primary?: boolean; searchable?: boolean }
  | { type: 'dateRange'; keyFrom: string; keyTo: string; label: string; primary?: boolean; datetime?: boolean }
  | { type: 'numberRange'; keyMin: string; keyMax: string; label: string; primary?: boolean };

export type FilterDef = { type: 'search'; key: string; placeholder?: string } | Advanced;
export type FilterValues = Record<string, string>;

interface FilterBarProps {
  filters: FilterDef[];
  value: FilterValues;
  onChange: (next: FilterValues) => void;
  /** Trailing slot for action buttons. */
  actions?: ReactNode;
  /** Debounce for the search box, ms. Default 350. */
  searchDebounce?: number;
  className?: string;
}

const inputStyle = {
  backgroundColor: 'var(--scholia-surface)',
  border: '1px solid var(--scholia-border)',
  color: 'var(--scholia-ink-900)',
  borderRadius: '12px',
} as const;
const labelClass = 'mb-1.5 block text-[10px] font-bold tracking-[0.12em] uppercase';

const keysOf = (f: Advanced): string[] =>
  f.type === 'select' ? [f.key] : f.type === 'dateRange' ? [f.keyFrom, f.keyTo] : [f.keyMin, f.keyMax];
const fmtD = (s?: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '…');

export function FilterBar({ filters, value, onChange, actions, searchDebounce = 350, className = '' }: FilterBarProps) {
  const [open, setOpen] = useState(false);
  const searchDef = filters.find((f) => f.type === 'search') as Extract<FilterDef, { type: 'search' }> | undefined;
  const rest = filters.filter((f): f is Advanced => f.type !== 'search');
  const primary = rest.filter((f) => f.primary);
  const advanced = rest.filter((f) => !f.primary);

  // Debounced search — snappy typing, one request once it settles.
  const [search, setSearch] = useState(searchDef ? value[searchDef.key] ?? '' : '');
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  onChangeRef.current = onChange;
  valueRef.current = value;
  useEffect(() => {
    if (!searchDef) return;
    const t = setTimeout(() => {
      if ((valueRef.current[searchDef.key] ?? '') !== search) {
        onChangeRef.current({ ...valueRef.current, [searchDef.key]: search });
      }
    }, searchDebounce);
    return () => clearTimeout(t);
  }, [search, searchDef, searchDebounce]);

  const set = (k: string, v: string) => onChange({ ...value, [k]: v });
  const clearKeys = (keys: string[]) => {
    const next = { ...value };
    keys.forEach((k) => delete next[k]);
    onChange(next);
  };
  const resetAll = () => { setSearch(''); onChange({}); };
  const activeAdvanced = advanced.filter((f) => keysOf(f).some((k) => value[k])).length;

  const chips = useMemo(() => {
    const out: { id: string; label: string; onRemove: () => void }[] = [];
    if (searchDef && value[searchDef.key]) {
      out.push({ id: 'search', label: `« ${value[searchDef.key]} »`, onRemove: () => { setSearch(''); clearKeys([searchDef.key]); } });
    }
    for (const f of rest) {
      if (f.type === 'select') {
        const v = value[f.key];
        if (!v) continue;
        const opt = f.options.find((o) => String(o.value) === v);
        out.push({ id: f.key, label: `${f.label}: ${opt?.label ?? v}`, onRemove: () => clearKeys([f.key]) });
      } else if (f.type === 'dateRange') {
        const a = value[f.keyFrom];
        const b = value[f.keyTo];
        if (!a && !b) continue;
        out.push({ id: f.keyFrom, label: `${f.label}: ${fmtD(a)} – ${fmtD(b)}`, onRemove: () => clearKeys([f.keyFrom, f.keyTo]) });
      } else {
        const a = value[f.keyMin];
        const b = value[f.keyMax];
        if (!a && !b) continue;
        out.push({ id: f.keyMin, label: `${f.label}: ${a || '…'}–${b || '…'}`, onRemove: () => clearKeys([f.keyMin, f.keyMax]) });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, rest, searchDef]);

  const renderControl = (f: Advanced, inPanel: boolean) => {
    if (f.type === 'select') {
      return inPanel ? (
        <FormSelect key={f.key} label={f.label} value={value[f.key] ?? ''} onChange={(v) => set(f.key, v)} placeholder="Tous" options={f.options} searchable={f.searchable} />
      ) : (
        <div key={f.key} className="min-w-[140px]">
          <FormSelect size="sm" value={value[f.key] ?? ''} onChange={(v) => set(f.key, v)} placeholder={f.label} options={f.options} searchable={f.searchable} />
        </div>
      );
    }
    if (f.type === 'dateRange') {
      return (
        <div key={f.keyFrom}>
          <span className={labelClass} style={{ color: 'var(--scholia-ink-500)' }}>{f.label}</span>
          <div className="grid grid-cols-2 gap-2">
            <DatePicker value={value[f.keyFrom] ?? ''} onChange={(v) => set(f.keyFrom, v && f.datetime ? `${v}T00:00:00` : v)} placeholder="Du…" />
            <DatePicker value={value[f.keyTo] ?? ''} onChange={(v) => set(f.keyTo, v && f.datetime ? `${v}T23:59:59` : v)} placeholder="Au…" />
          </div>
        </div>
      );
    }
    return (
      <div key={f.keyMin}>
        <span className={labelClass} style={{ color: 'var(--scholia-ink-500)' }}>{f.label}</span>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" placeholder="Min" value={value[f.keyMin] ?? ''} onChange={(e) => set(f.keyMin, e.target.value)} className="w-full px-3 py-2.5 text-[13px] outline-none" style={inputStyle} />
          <input type="number" placeholder="Max" value={value[f.keyMax] ?? ''} onChange={(e) => set(f.keyMax, e.target.value)} className="w-full px-3 py-2.5 text-[13px] outline-none" style={inputStyle} />
        </div>
      </div>
    );
  };

  return (
    <div className={`mb-4 ${className}`}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        {searchDef && (
          <div
            className="t-surface flex h-10 min-w-[220px] max-w-[420px] flex-1 items-center gap-2 rounded-[12px] px-3.5 transition-all focus-within:shadow-[0_0_0_3px_var(--role-accent-soft)]"
            style={{ border: '1px solid var(--scholia-border)' }}
            onFocusCapture={(e) => (e.currentTarget.style.border = '1px solid var(--role-accent)')}
            onBlurCapture={(e) => (e.currentTarget.style.border = '1px solid var(--scholia-border)')}
          >
            <Search size={15} className="t-text-3 shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchDef.placeholder ?? 'Rechercher…'}
              className="t-text placeholder:t-text-3 min-w-0 flex-1 bg-transparent text-[13px] outline-none"
            />
            {search && <button type="button" onClick={() => setSearch('')} aria-label="Effacer" className="t-text-3 t-hover shrink-0 rounded-md p-0.5"><X size={14} /></button>}
          </div>
        )}

        {primary.map((f) => renderControl(f, false))}

        {advanced.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="ring-focus flex h-10 shrink-0 items-center gap-2 rounded-[12px] px-3.5 text-[13px] font-medium transition-all"
            style={
              open || activeAdvanced > 0
                ? { border: '1px solid var(--role-accent)', background: 'var(--role-accent-soft)', color: 'var(--role-accent)' }
                : { border: '1px solid var(--scholia-border)', background: 'var(--scholia-surface)', color: 'var(--scholia-ink-600)' }
            }
          >
            <SlidersHorizontal size={15} />
            Filtres
            {activeAdvanced > 0 && (
              <span className="num flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-bold text-white" style={{ background: 'var(--role)' }}>
                {activeAdvanced}
              </span>
            )}
          </button>
        )}

        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>

      {/* Advanced panel */}
      {open && advanced.length > 0 && (
        <div className="t-surface mt-2 grid grid-cols-1 gap-4 rounded-2xl border t-border p-4 sm:grid-cols-2 lg:grid-cols-3" style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
          {advanced.map((f) => renderControl(f, true))}
        </div>
      )}

      {/* Active filter chips */}
      {chips.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={c.onRemove}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-medium transition hover:opacity-80"
              style={{ background: 'color-mix(in srgb, var(--role) 12%, transparent)', color: 'var(--role)' }}
            >
              {c.label}
              <X size={12} />
            </button>
          ))}
          <button type="button" onClick={resetAll} className="t-text-3 t-hover rounded-full px-2.5 py-1 text-[11.5px] font-medium">
            Tout effacer
          </button>
        </div>
      )}
    </div>
  );
}
