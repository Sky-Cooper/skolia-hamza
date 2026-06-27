import type { ReactNode } from 'react';
import { Plus } from 'lucide-react';

interface AddButtonProps {
  label: string;
  onClick: () => void;
  /** Override the leading icon (defaults to a plus). */
  icon?: ReactNode;
  className?: string;
}

/** Reusable gold "Add / Nouveau" call-to-action button. */
export function AddButton({ label, onClick, icon, className = '' }: AddButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`ring-focus flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-[12.5px] font-semibold text-white transition hover:opacity-90 ${className}`}
      style={{ background: 'var(--gold)' }}
    >
      {icon ?? <Plus size={16} strokeWidth={2.4} />}
      {label}
    </button>
  );
}
