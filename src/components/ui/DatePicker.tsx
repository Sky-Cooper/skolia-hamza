import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

const POPOVER_W = 280;
const POPOVER_H = 360;

interface DatePickerProps {
  label?: string;
  /** ISO date string `YYYY-MM-DD` (or '' when empty). */
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  /** Latest selectable ISO date (e.g. today for a birth date). */
  max?: string;
  /** Earliest selectable ISO date. */
  min?: string;
}

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const WEEKDAYS = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

/** Parse `YYYY-MM-DD` into [y, m, d] without timezone drift. */
function parseISO(s?: string): [number, number, number] | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
}
const toISO = (y: number, m: number, d: number) =>
  `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const daysInMonth = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
/** Monday-first weekday index (0 = Monday … 6 = Sunday) of the 1st. */
const firstWeekday = (y: number, m: number) => (new Date(y, m, 1).getDay() + 6) % 7;

function formatDisplay(value?: string) {
  const p = parseISO(value);
  if (!p) return null;
  return `${p[2]} ${MONTHS[p[1]].toLowerCase()} ${p[0]}`;
}

/**
 * Branded date picker — same trigger/popover language as FormSelect,
 * with the role accent on the selected day. Emits an ISO `YYYY-MM-DD` string.
 */
export function DatePicker({
  label, value, onChange, placeholder = 'Sélectionner une date…',
  required, disabled, error, max, min,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'days' | 'months' | 'years'>('days');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const selected = parseISO(value);
  const today = new Date();
  const [viewY, setViewY] = useState(selected?.[0] ?? today.getFullYear());
  const [viewM, setViewM] = useState(selected?.[1] ?? today.getMonth());

  const close = () => { setOpen(false); setMode('days'); };

  // Re-sync the visible month when an external value lands while closed.
  useEffect(() => {
    if (!open && selected) {
      setViewY(selected[0]);
      setViewM(selected[1]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Position the portalled popover next to the trigger, flipping up when tight.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      let left = Math.min(r.left, window.innerWidth - POPOVER_W - 8);
      left = Math.max(8, left);
      const spaceBelow = window.innerHeight - r.bottom;
      const top =
        spaceBelow < POPOVER_H && r.top > spaceBelow
          ? r.top - POPOVER_H - 6
          : r.bottom + 6;
      setPos({ top, left });
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const t = e.target as Node;
      if (
        triggerRef.current && !triggerRef.current.contains(t) &&
        popoverRef.current && !popoverRef.current.contains(t)
      ) {
        close();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const maxP = parseISO(max);
  const minP = parseISO(min);
  const outOfRange = (y: number, m: number, d: number) => {
    const iso = toISO(y, m, d);
    if (max && iso > max) return true;
    if (min && iso < min) return true;
    return false;
  };

  const display = formatDisplay(value);
  const isPlaceholder = !display;
  const borderColor = error
    ? 'var(--color-danger)'
    : open
      ? 'var(--skolia-navy)'
      : 'var(--scholia-border)';

  const prevMonth = () => {
    if (viewM === 0) { setViewM(11); setViewY(viewY - 1); } else setViewM(viewM - 1);
  };
  const nextMonth = () => {
    if (viewM === 11) { setViewM(0); setViewY(viewY + 1); } else setViewM(viewM + 1);
  };

  const pick = (d: number) => {
    if (outOfRange(viewY, viewM, d)) return;
    onChange?.(toISO(viewY, viewM, d));
    setOpen(false);
    setMode('days');
  };

  const leading = firstWeekday(viewY, viewM);
  const total = daysInMonth(viewY, viewM);
  const yearStart = viewY - (viewY % 12);

  return (
    <div className="relative">
      {label && (
        <label
          className="mb-2 block text-[10px] font-black tracking-[0.14em] uppercase"
          style={{ color: error ? 'var(--color-danger)' : 'var(--scholia-ink-400)' }}
        >
          {label}
          {required && <span className="ml-0.5" style={{ color: 'var(--color-danger)' }}>*</span>}
        </label>
      )}

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2 py-3.5 pr-4 pl-11 text-left text-[13px] font-medium transition-all"
        style={{
          position: 'relative',
          backgroundColor: 'var(--scholia-surface)',
          border: `1px solid ${borderColor}`,
          borderRadius: 'var(--radius-xl)',
          color: isPlaceholder ? 'var(--scholia-ink-300)' : 'var(--scholia-ink-900)',
          boxShadow: open ? '0 0 0 3px rgba(10,31,63,0.07)' : 'none',
          opacity: disabled ? 0.5 : 1,
          cursor: disabled ? 'not-allowed' : 'pointer',
        }}
      >
        <CalendarIcon
          className="absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2"
          style={{ color: error ? 'var(--color-danger)' : open ? 'var(--skolia-navy)' : 'var(--scholia-ink-300)' }}
        />
        <span className="truncate">{display ?? placeholder}</span>
      </button>

      {error && (
        <p className="mt-1.5 text-[11px] font-semibold" style={{ color: 'var(--color-danger)' }}>
          {error}
        </p>
      )}

      {open && createPortal(
        <div
          ref={popoverRef}
          className="fixed z-[300] p-3"
          style={{
            top: pos.top,
            left: pos.left,
            width: POPOVER_W,
            backgroundColor: 'var(--scholia-surface)',
            border: '1px solid var(--scholia-border)',
            borderRadius: '16px',
            boxShadow: '0 16px 40px -12px rgba(10,31,63,0.25)',
            fontFamily: 'var(--font-sans)',
          }}
        >
          {/* Header */}
          <div className="mb-2 flex items-center justify-between">
            <NavBtn onClick={mode === 'years' ? () => setViewY((y) => y - 12) : mode === 'months' ? () => setViewY((y) => y - 1) : prevMonth}>
              <ChevronLeft size={16} />
            </NavBtn>

            <button
              type="button"
              onClick={() => setMode((m) => (m === 'days' ? 'months' : m === 'months' ? 'years' : 'days'))}
              className="t-hover rounded-lg px-2.5 py-1 text-[13px] font-semibold transition"
              style={{ color: 'var(--scholia-ink-800)' }}
            >
              {mode === 'days' && `${MONTHS[viewM]} ${viewY}`}
              {mode === 'months' && viewY}
              {mode === 'years' && `${yearStart} – ${yearStart + 11}`}
            </button>

            <NavBtn onClick={mode === 'years' ? () => setViewY((y) => y + 12) : mode === 'months' ? () => setViewY((y) => y + 1) : nextMonth}>
              <ChevronRight size={16} />
            </NavBtn>
          </div>

          {/* Days view */}
          {mode === 'days' && (
            <>
              <div className="mb-1 grid grid-cols-7">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-1 text-center text-[10px] font-semibold" style={{ color: 'var(--scholia-ink-400)' }}>
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-0.5">
                {Array.from({ length: leading }).map((_, i) => <div key={`b${i}`} />)}
                {Array.from({ length: total }, (_, i) => i + 1).map((d) => {
                  const isSel = !!selected && selected[0] === viewY && selected[1] === viewM && selected[2] === d;
                  const isToday =
                    today.getFullYear() === viewY && today.getMonth() === viewM && today.getDate() === d;
                  const disabledDay = outOfRange(viewY, viewM, d);
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={disabledDay}
                      onClick={() => pick(d)}
                      className="flex h-8 items-center justify-center rounded-lg text-[12.5px] transition"
                      style={{
                        background: isSel ? 'var(--role)' : 'transparent',
                        color: isSel
                          ? '#fff'
                          : disabledDay
                            ? 'var(--scholia-ink-300)'
                            : 'var(--scholia-ink-800)',
                        fontWeight: isSel || isToday ? 600 : 400,
                        border: isToday && !isSel ? '1px solid var(--role)' : '1px solid transparent',
                        cursor: disabledDay ? 'not-allowed' : 'pointer',
                        opacity: disabledDay ? 0.4 : 1,
                      }}
                      onMouseEnter={(e) => {
                        if (!isSel && !disabledDay) e.currentTarget.style.background = 'var(--scholia-ink-50)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSel) e.currentTarget.style.background = 'transparent';
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Months view */}
          {mode === 'months' && (
            <div className="grid grid-cols-3 gap-1.5">
              {MONTHS.map((mo, i) => {
                const isSel = !!selected && selected[0] === viewY && selected[1] === i;
                return (
                  <GridCell key={mo} selected={isSel} onClick={() => { setViewM(i); setMode('days'); }}>
                    {mo.slice(0, 4)}
                  </GridCell>
                );
              })}
            </div>
          )}

          {/* Years view */}
          {mode === 'years' && (
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 12 }, (_, i) => yearStart + i).map((y) => {
                const isSel = !!selected && selected[0] === y;
                const yDisabled =
                  (maxP && y > maxP[0]) || (minP && y < minP[0]);
                return (
                  <GridCell key={y} selected={isSel} disabled={!!yDisabled} onClick={() => { setViewY(y); setMode('months'); }}>
                    {y}
                  </GridCell>
                );
              })}
            </div>
          )}

          {/* Footer */}
          <div className="mt-2 flex items-center justify-between border-t pt-2" style={{ borderColor: 'var(--scholia-border)' }}>
            <button
              type="button"
              onClick={() => { onChange?.(''); setOpen(false); setMode('days'); }}
              className="t-hover rounded-lg px-2 py-1 text-[11px] font-medium transition"
              style={{ color: 'var(--scholia-ink-400)' }}
            >
              Effacer
            </button>
            <button
              type="button"
              onClick={() => {
                const t = new Date();
                if (outOfRange(t.getFullYear(), t.getMonth(), t.getDate())) return;
                onChange?.(toISO(t.getFullYear(), t.getMonth(), t.getDate()));
                setOpen(false);
                setMode('days');
              }}
              className="rounded-lg px-2 py-1 text-[11px] font-semibold transition"
              style={{ color: 'var(--role)' }}
            >
              Aujourd'hui
            </button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function NavBtn({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="t-hover flex h-7 w-7 items-center justify-center rounded-lg transition"
      style={{ color: 'var(--scholia-ink-500)' }}
    >
      {children}
    </button>
  );
}

function GridCell({
  selected, disabled, onClick, children,
}: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex h-9 items-center justify-center rounded-lg text-[12.5px] transition"
      style={{
        background: selected ? 'var(--role)' : 'transparent',
        color: selected ? '#fff' : disabled ? 'var(--scholia-ink-300)' : 'var(--scholia-ink-800)',
        fontWeight: selected ? 600 : 400,
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
      onMouseEnter={(e) => { if (!selected && !disabled) e.currentTarget.style.background = 'var(--scholia-ink-50)'; }}
      onMouseLeave={(e) => { if (!selected) e.currentTarget.style.background = 'transparent'; }}
    >
      {children}
    </button>
  );
}
