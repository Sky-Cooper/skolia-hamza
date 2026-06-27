import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Toast, type ToastType } from '../../components/ui';

export function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-[12px]">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={13} className="t-text-3" />}
          {it.onClick ? <button type="button" onClick={it.onClick} className="t-text-3 hover:t-text transition">{it.label}</button> : <span className="t-text font-medium">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}

export const BackBtn = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl border t-border transition"><ChevronLeft size={18} /></button>
);

export function InfoCard({ title, rows }: { title: string; rows: { label: string; value: string; icon: ReactNode }[] }) {
  return (
    <div className="t-surface rounded-2xl border t-border p-4">
      <div className="t-text-3 mb-3 text-[11px] font-medium uppercase tracking-wide">{title}</div>
      <div className="flex flex-col gap-2.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <span className="t-text-3 mt-0.5 shrink-0">{r.icon}</span>
            <div className="min-w-0">
              <div className="t-text-3 text-[11px]">{r.label}</div>
              <div className="t-text-2 whitespace-pre-wrap text-[13px]">{r.value}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Local toast helper returning a fire() and a slot to render. */
export function useToast() {
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });
  const slot = toast ? <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div> : null;
  return { fire, slot };
}

export const hhmm = (s?: string | null) => (s ? s.slice(0, 5) : '');
