import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';

export interface FormSelectOption {
  value: string | number;
  label: string;
  /** Optional green tag shown after the label (e.g. "En cours"). */
  note?: string;
}

interface FormSelectProps {
  label?: string;
  options: FormSelectOption[];
  placeholder?: string;
  value?: string | number;
  onChange?: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  /** `md` = roomy form control (default); `sm` = compact toolbar control. */
  size?: 'sm' | 'md';
  /** Show a type-to-search box in the dropdown. Auto-enabled for long lists. */
  searchable?: boolean;
}

/** Custom dropdown — ported from the school-front reference UI. */
export function FormSelect({
  label,
  options,
  placeholder,
  value,
  onChange,
  disabled,
  required,
  size = 'md',
  searchable,
}: FormSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => { if (!open) setQuery(''); }, [open]);

  const selected = options.find((o) => String(o.value) === String(value));
  const isPlaceholder = !selected;
  const showSearch = searchable ?? options.length > 6;
  const filtered = showSearch && query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  return (
    <div className="relative" ref={ref}>
      {label && (
        <label
          className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] uppercase"
          style={{ color: 'var(--scholia-ink-500)' }}
        >
          {label}
          {required && <span className="ml-0.5" style={{ color: 'var(--color-danger)' }}>*</span>}
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 pr-9 text-left text-[13px] transition-all ${
          size === 'sm' ? 'h-10 px-3.5' : 'px-4 py-3'
        }`}
        style={{
          backgroundColor: 'var(--scholia-surface)',
          border: open ? '1.5px solid var(--role-accent)' : '1px solid var(--scholia-border)',
          borderRadius: size === 'sm' ? '12px' : 'var(--radius-xl)',
          boxShadow: open ? '0 0 0 3px var(--role-accent-soft)' : undefined,
          color: isPlaceholder ? 'var(--scholia-ink-300)' : 'var(--scholia-ink-800)',
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          {selected?.label ?? placeholder ?? ''}
          {selected?.note && <span className="shrink-0 text-[11px] font-semibold" style={{ color: 'var(--teal)' }}>· {selected.note}</span>}
        </span>
        <ChevronDown
          className="h-4 w-4 shrink-0 transition-transform"
          style={{ color: 'var(--scholia-ink-400)', transform: open ? 'rotate(180deg)' : 'none' }}
        />
      </button>

      {open && (
        <div
          className="absolute right-0 left-0 z-50 mt-1.5"
          style={{
            backgroundColor: 'var(--scholia-surface)',
            border: '1px solid var(--scholia-border)',
            borderRadius: '14px',
            boxShadow: '0 16px 40px -12px rgba(10,31,63,0.25)',
            top: '100%',
          }}
        >
          {showSearch && (
            <div className="border-b px-2 pt-2 pb-1.5" style={{ borderColor: 'var(--scholia-border)' }}>
              <div className="flex items-center gap-2 rounded-lg px-2.5" style={{ background: 'var(--scholia-ink-50)' }}>
                <Search className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--scholia-ink-400)' }} />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher…"
                  className="w-full bg-transparent py-2 text-[12.5px] outline-none"
                  style={{ color: 'var(--scholia-ink-800)' }}
                />
              </div>
            </div>
          )}
          <ul className="max-h-52 overflow-y-auto py-1.5">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-[12px]" style={{ color: 'var(--scholia-ink-400)' }}>
                Aucun résultat
              </li>
            ) : (
              filtered.map((opt, i) => {
                const active = String(opt.value) === String(value);
                return (
                  <li
                    key={`${opt.value}-${i}`}
                    onClick={() => {
                      onChange?.(String(opt.value));
                      setOpen(false);
                    }}
                    className="flex cursor-pointer items-center justify-between px-4 py-2.5 text-[13px] transition-colors"
                    style={{
                      color: active ? 'var(--role-accent)' : 'var(--scholia-ink-800)',
                      backgroundColor: active ? 'var(--role-accent-soft)' : '',
                      fontWeight: active ? 600 : 400,
                    }}
                    onMouseEnter={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = 'var(--scholia-ink-50)';
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = '';
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      {opt.label}
                      {opt.note && <span className="shrink-0 text-[11px] font-semibold" style={{ color: 'var(--teal)' }}>· {opt.note}</span>}
                    </span>
                    {active && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: 'var(--role-accent)' }}
                      />
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
