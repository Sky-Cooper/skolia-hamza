import { useState, type ReactNode } from 'react';
import { ChevronUp, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { Card } from './Card';
import { ColumnFilter } from './ColumnFilter';
import type { Column, ColumnAlign } from './DataTable';

export type { Column } from './DataTable';

export type GridFilters = Record<string, string>;

export interface GridTableProps<T> {
  columns: Column<T>[];
  data: T[];
  /** Stable row key (defaults to the row index). */
  rowKey?: (row: T, index: number) => string | number;
  onRowClick?: (row: T, index: number) => void;
  /** Header bar above the grid. */
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Shows shimmer placeholder rows while an API call is in flight. */
  loading?: boolean;
  /** How many skeleton rows to render while loading. Default 5. */
  loadingRows?: number;
  /** Shown when `data` is empty (and not loading). */
  emptyMessage?: ReactNode;
  /** Min width before the grid scrolls horizontally (px). Default 560. */
  minWidth?: number;
  /** Keep the header visible while the body scrolls. */
  stickyHeader?: boolean;
  /** Trailing right-aligned action cell per row (edit, download, …). */
  rowActions?: (row: T, index: number) => ReactNode;
  /** Grid track width for the actions column. Default '88px'. */
  actionsWidth?: string;
  className?: string;
  /** When any column declares a `filter`, bind the per-column controls to this value. */
  filters?: GridFilters;
  onFiltersChange?: (next: GridFilters) => void;
}

const ALIGN: Record<ColumnAlign, string> = {
  left: 'text-left justify-start',
  center: 'text-center justify-center',
  right: 'text-right justify-end',
};

/**
 * GridTable — the SKOLIA prototype's grid table (skolia (1)/pages/finance.jsx):
 * a panel header row + hoverable body rows sharing one `grid-template-columns`,
 * with built-in loading skeletons and an empty state for API-backed sections.
 *
 *   <GridTable
 *     title="Factures impayées" subtitle="Prioritaires"
 *     loading={isLoading}
 *     data={invoices}
 *     rowKey={(r) => r.id}
 *     columns={[
 *       { key: 'family', header: 'Famille', width: '2fr', render: (r) => … },
 *       { key: 'amount', header: 'Montant', width: '1fr', align: 'right', render: (r) => … },
 *     ]}
 *   />
 */
export function GridTable<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  title,
  subtitle,
  actions,
  loading = false,
  loadingRows = 5,
  emptyMessage = 'Aucune donnée',
  minWidth = 560,
  stickyHeader = false,
  className = '',
  filters,
  onFiltersChange,
}: GridTableProps<T>) {
  const gridTemplateColumns = columns.map((c) => c.width ?? '1fr').join(' ');
  const fv = filters ?? {};
  const setF = (key: string, value: string) => onFiltersChange?.({ ...fv, [key]: value });
  const [clientSort, setClientSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const displayData = (() => {
    if (!clientSort) return data;
    const col = columns.find((c) => c.key === clientSort.key);
    if (!col?.sortClient) return data;
    const cmp = col.sortClient;
    return [...data].sort((a, b) => (clientSort.dir === 'asc' ? cmp(a, b) : -cmp(a, b)));
  })();

  return (
    <Card className={`overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-3">
          <div className="flex items-baseline gap-2">
            {title && <h3 className="t-text text-[15px] font-semibold">{title}</h3>}
            {subtitle && <span className="t-text-3 text-[12px]">{subtitle}</span>}
          </div>
          {actions}
        </div>
      )}

      <div className="scroll-thin overflow-x-auto">
        <div style={{ minWidth }}>
          {/* Header band — each filterable column gets a filter icon that opens a small card */}
          <div
            className={`t-text-3 grid px-6 py-3 text-[11px] tracking-wide uppercase ${stickyHeader ? 'sticky top-0 z-20' : ''}`}
            style={{ gridTemplateColumns, background: 'var(--panel)' }}
          >
            {columns.map((col) => {
              const f = col.filter;
              const sortable = !!col.sort || !!col.sortClient;
              const sortState: 'asc' | 'desc' | null = col.sort
                ? (fv.ordering === col.sort ? 'asc' : fv.ordering === `-${col.sort}` ? 'desc' : null)
                : col.sortClient ? (clientSort?.key === col.key ? clientSort.dir : null) : null;
              const toggleSort = () => {
                if (col.sort) setF('ordering', sortState === null ? col.sort : sortState === 'asc' ? `-${col.sort}` : '');
                else setClientSort(sortState === null ? { key: col.key, dir: 'asc' } : sortState === 'asc' ? { key: col.key, dir: 'desc' } : null);
              };
              return (
                <div key={col.key} className={`flex items-center gap-1 ${ALIGN[col.align ?? 'left']} ${col.headerClassName ?? ''}`}>
                  {sortable ? (
                    <button type="button" onClick={(e) => { e.stopPropagation(); toggleSort(); }} className="ring-focus group/sort flex min-w-0 items-center gap-1 rounded transition" style={sortState ? { color: 'var(--role)' } : undefined}>
                      <span className="truncate">{col.header}</span>
                      {sortState === 'asc' ? <ChevronUp size={13} className="shrink-0" /> : sortState === 'desc' ? <ChevronDown size={13} className="shrink-0" /> : <ChevronsUpDown size={13} className="shrink-0 opacity-35 group-hover/sort:opacity-70" />}
                    </button>
                  ) : (
                    <span className="truncate">{col.header}</span>
                  )}
                  {f && onFiltersChange && (
                    <ColumnFilter label={col.header} filter={f} filters={fv} setFilter={setF} defaultKey={col.key} align={col.align === 'right' ? 'right' : 'left'} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Body — only show skeletons on the very first load; on refetch (filter/page
              change) keep the current rows visible and dim them, so it doesn't "reload". */}
          {loading && data.length === 0 ? (
            Array.from({ length: loadingRows }).map((_, i) => (
              <div
                key={`sk-${i}`}
                className="grid items-center px-6 py-3.5"
                style={{ gridTemplateColumns, borderTop: '1px solid var(--border)' }}
              >
                {columns.map((col) => (
                  <div key={col.key} className={`flex min-w-0 items-center ${ALIGN[col.align ?? 'left']}`}>
                    <span
                      className="h-3 animate-pulse rounded"
                      style={{
                        background: 'var(--active)',
                        width: `${55 + ((i * 13 + col.key.length * 7) % 35)}%`,
                      }}
                    />
                  </div>
                ))}
              </div>
            ))
          ) : data.length === 0 ? (
            <div
              className="t-text-3 px-6 py-10 text-center text-[13px]"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              {emptyMessage}
            </div>
          ) : (
            <div className={loading ? 'pointer-events-none opacity-55 transition-opacity' : 'transition-opacity'}>
            {displayData.map((row, i) => (
              <div
                key={rowKey ? rowKey(row, i) : i}
                onClick={onRowClick ? () => onRowClick(row, i) : undefined}
                className={`t-hover grid items-center px-6 py-3.5 transition ${
                  onRowClick ? 'cursor-pointer' : ''
                }`}
                style={{ gridTemplateColumns, borderTop: '1px solid var(--border)' }}
              >
                {columns.map((col) => {
                  const content = col.render
                    ? col.render(row, i)
                    : ((row as Record<string, unknown>)[col.key] as ReactNode);
                  return (
                    <div
                      key={col.key}
                      className={`flex min-w-0 items-center ${ALIGN[col.align ?? 'left']} ${col.className ?? ''}`}
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
