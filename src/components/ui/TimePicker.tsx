import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, ChevronDown } from 'lucide-react';

interface TimePickerProps {
  label?: string;
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  /** Minutes between suggestions (default 30). */
  step?: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Coerce loose input ("8", "8.30", "8h5", "08:5") to "HH:MM" — or '' / as-is. */
function normalize(raw: string): string {
  const s = raw.trim();
  if (!s) return '';
  const m = s.match(/^(\d{1,2})\s*[:hH.\s]?\s*(\d{0,2})$/);
  if (!m) return s;
  let h = Number(m[1]);
  let min = m[2] === '' ? 0 : Number(m[2]);
  if (h > 23) h = 23;
  if (min > 59) min = 59;
  return `${pad(h)}:${pad(min)}`;
}

/** Time field — type it freely (HH:MM) or pick from the dropdown of slots. */
export function TimePicker({ label, value = '', onChange, placeholder = 'HH:MM', required, disabled, step = 30 }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(value);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const textRef = useRef(text); textRef.current = text;
  const valueRef = useRef(value); valueRef.current = value;
  const onChangeRef = useRef(onChange); onChangeRef.current = onChange;

  useEffect(() => { setText(value); }, [value]);

  // Commit (normalize + emit) when clicking outside.
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        const n = normalize(textRef.current);
        if (n !== textRef.current) setText(n);
        if (n !== valueRef.current) onChangeRef.current?.(n);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const options = useMemo(() => {
    const out: string[] = [];
    for (let m = 0; m < 24 * 60; m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
    return out;
  }, [step]);
  const typed = text.replace(/[^\d:]/g, '').slice(0, 5);
  const filtered = typed ? options.filter((o) => o.startsWith(typed)) : options;
  const norm = normalize(text);

  // Scroll the active option into view when opening.
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector('[data-active="true"]') as HTMLElement | null;
    if (el) el.scrollIntoView({ block: 'center' });
  }, [open]);

  const pick = (t: string) => { setText(t); onChange?.(t); setOpen(false); };
  const commit = () => { const n = normalize(text); setText(n); if (n !== value) onChange?.(n); };

  return (
    <div className="relative" ref={ref}>
      {label && (
        <label className="mb-1.5 block text-[11px] font-bold tracking-[0.12em] uppercase" style={{ color: 'var(--scholia-ink-500)' }}>
          {label}{required && <span className="ml-0.5" style={{ color: 'var(--color-danger)' }}>*</span>}
        </label>
      )}
      <div
        className="flex items-center gap-2 px-4 py-3"
        style={{ backgroundColor: 'var(--scholia-surface)', border: open ? '1.5px solid var(--role-accent)' : '1px solid var(--scholia-border)', borderRadius: 'var(--radius-xl)', boxShadow: open ? '0 0 0 3px var(--role-accent-soft)' : undefined, opacity: disabled ? 0.5 : 1 }}
      >
        <Clock className="h-4 w-4 shrink-0" style={{ color: 'var(--scholia-ink-400)' }} />
        <input
          value={text}
          disabled={disabled}
          onChange={(e) => { setText(e.target.value); if (!open) setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); setOpen(false); } else if (e.key === 'Escape') { setOpen(false); } }}
          placeholder={placeholder}
          inputMode="numeric"
          className="w-full bg-transparent text-[13px] outline-none"
          style={{ color: 'var(--scholia-ink-800)' }}
        />
        <button type="button" tabIndex={-1} disabled={disabled} onMouseDown={(e) => { e.preventDefault(); setOpen((o) => !o); }}>
          <ChevronDown className="h-4 w-4 transition-transform" style={{ color: 'var(--scholia-ink-400)', transform: open ? 'rotate(180deg)' : 'none' }} />
        </button>
      </div>

      {open && (
        <div
          ref={listRef}
          className="absolute right-0 left-0 z-50 mt-1.5 max-h-56 overflow-y-auto py-1"
          style={{ backgroundColor: 'var(--scholia-surface)', border: '1px solid var(--scholia-border)', borderRadius: '14px', boxShadow: '0 16px 40px -12px rgba(10,31,63,0.25)', top: '100%' }}
        >
          {(filtered.length ? filtered : options).map((t) => {
            const active = t === norm;
            return (
              <button
                key={t}
                type="button"
                data-active={active}
                onMouseDown={(e) => { e.preventDefault(); pick(t); }}
                className="flex w-full items-center px-4 py-2 text-[13px] transition-colors"
                style={{ color: active ? 'var(--role-accent)' : 'var(--scholia-ink-800)', backgroundColor: active ? 'var(--role-accent-soft)' : '', fontWeight: active ? 600 : 400 }}
                onMouseEnter={(e) => { if (!active) e.currentTarget.style.backgroundColor = 'var(--scholia-ink-50)'; }}
                onMouseLeave={(e) => { if (!active) e.currentTarget.style.backgroundColor = ''; }}
              >
                {t}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
