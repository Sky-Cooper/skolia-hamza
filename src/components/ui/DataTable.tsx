import type { ReactNode } from 'react';
import { Card } from './Card';

export type ColumnAlign = 'left' | 'center' | 'right';

export interface Column<T> {
  /** Unique column id (also the default data accessor). */
  key: string;
  /** Header label. */
  header: ReactNode;
  /** CSS grid track size for this column (e.g. '2fr', '1fr', '80px'). Default '1fr'. */
  width?: string;
  align?: ColumnAlign;
  /** Custom cell renderer; falls back to `row[key]`. */
  render?: (row: T, index: number) => ReactNode;
  /** Extra classes applied to the cell. */
  className?: string;
  /** Extra classes applied to the header cell. */
  headerClassName?: string;
  /**
   * Optional in‑grid column filter, rendered as a control row beneath the header.
   * `key` defaults to the column `key`; provide one to target a specific filter param.
   */
  filter?: ColumnFilter;
  /**
   * Make the column sortable via a header arrow. The value is the backend
   * `ordering` field (e.g. 'name'); clicking cycles asc → desc → none.
   */
  sort?: string;
  /**
   * Client-side sort comparator (for computed columns the backend can't order,
   * e.g. a derived count). Sorts the current page only. Cycles asc → desc → none.
   */
  sortClient?: (a: T, b: T) => number;
}

export type ColumnFilter =
  | { type: 'search'; key?: string; placeholder?: string }
  | { type: 'select'; key?: string; options: { value: string; label: string }[]; placeholder?: string; searchable?: boolean }
  | { type: 'dateRange'; keyFrom: string; keyTo: string; datetime?: boolean }
  | { type: 'numberRange'; keyMin: string; keyMax: string; placeholder?: string };

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  /** Stable row key (defaults to the row index). */
  rowKey?: (row: T, index: number) => string | number;
  onRowClick?: (row: T, index: number) => void;
  /** Optional title bar above the grid. */
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /** Shown when `data` is empty. */
  emptyMessage?: ReactNode;
  /** Min width before the table scrolls horizontally (px). Default 560. */
  minWidth?: number;
  /** Keep the header visible while the body scrolls. */
  stickyHeader?: boolean;
  className?: string;
}

const ALIGN: Record<ColumnAlign, string> = {
  left: 'text-left justify-start',
  center: 'text-center justify-center',
  right: 'text-right justify-end',
};

/**
 * Reusable CSS-grid data table — same UI as the SKOLIA prototype:
 * panel header row + hoverable body rows sharing one `grid-template-columns`.
 *
 *   <DataTable
 *     data={leads}
 *     rowKey={(r) => r.id}
 *     columns={[
 *       { key: 'name', header: 'Élève', width: '2fr', render: (r) => <Avatar .../> },
 *       { key: 'score', header: 'Score', width: '1fr', render: (r) => <Progress .../> },
 *     ]}
 *   />
 */
export function DataTable<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  title,
  subtitle,
  actions,
  emptyMessage = 'Aucune donnée',
  minWidth = 560,
  stickyHeader = false,
  className = '',
}: DataTableProps<T>) {
  const gridTemplateColumns = columns.map((c) => c.width ?? '1fr').join(' ');

  return (
    <Card className={`overflow-hidden ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-baseline gap-2">
            {title && <h3 className="t-text text-[15px] font-semibold">{title}</h3>}
            {subtitle && <span className="t-text-3 text-[12px]">{subtitle}</span>}
          </div>
          {actions}
        </div>
      )}

      <div className="scroll-thin overflow-x-auto">
        <div style={{ minWidth }}>
          {/* Header */}
          <div
            className={`t-text-3 grid px-6 py-3 text-[11px] tracking-wide uppercase ${
              stickyHeader ? 'sticky top-0 z-10' : ''
            }`}
            style={{ gridTemplateColumns, background: 'var(--panel)' }}
          >
            {columns.map((col) => (
              <div
                key={col.key}
                className={`flex items-center ${ALIGN[col.align ?? 'left']} ${col.headerClassName ?? ''}`}
              >
                {col.header}
              </div>
            ))}
          </div>

          {/* Body */}
          {data.length === 0 ? (
            <div
              className="t-text-3 px-6 py-10 text-center text-[13px]"
              style={{ borderTop: '1px solid var(--border)' }}
            >
              {emptyMessage}
            </div>
          ) : (
            data.map((row, i) => (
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
            ))
          )}
        </div>
      </div>
    </Card>
  );
}
