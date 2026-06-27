import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  /** Tailwind max-width class. Default `max-w-lg`. */
  maxWidth?: string;
}

/** Reusable centered modal (backdrop, header + close, Escape to dismiss). */
export function Modal({ open, title, onClose, children, maxWidth = 'max-w-lg' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  // Portal to <body> so the fixed overlay covers the whole viewport (sidebar +
  // header), not just the content column — the [data-route] transform would
  // otherwise become the containing block for position: fixed.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/45 p-4 sm:items-center"
      onClick={onClose}
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`t-surface relative my-auto w-full ${maxWidth} overflow-hidden rounded-2xl border t-border`}
        style={{ boxShadow: '0 24px 60px rgba(0,0,0,0.30)', fontFamily: 'var(--font-sans)' }}
      >
        <div className="flex items-center justify-between border-b t-border px-5 py-3">
          <span className="t-text text-[14px] font-semibold">{title}</span>
          <button type="button" onClick={onClose} aria-label="Fermer" className="t-text-3 t-hover ring-focus flex h-8 w-8 items-center justify-center rounded-lg transition">
            <X size={16} />
          </button>
        </div>
        <div className="scroll-thin max-h-[78vh] overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
