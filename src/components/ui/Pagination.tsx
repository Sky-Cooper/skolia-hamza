import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  count: number;
  pageSize: number;
  onChange: (page: number) => void;
}

/** Branded prev/next pager with a count label — hidden on a single page. */
export function Pagination({ page, count, pageSize, onChange }: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(count / pageSize));
  if (totalPages <= 1) return null;
  const btn = 't-text-2 t-hover ring-focus flex h-8 w-8 items-center justify-center rounded-lg border t-border transition disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="mt-4 flex items-center justify-between">
      <span className="t-text-3 text-[12px]">
        <span className="num">{count}</span> résultats · page <span className="num">{page}</span>/<span className="num">{totalPages}</span>
      </span>
      <div className="flex items-center gap-1.5">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Précédent">
          <ChevronLeft size={16} />
        </button>
        <button type="button" className={btn} disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Suivant">
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
