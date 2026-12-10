import type { ReactNode } from 'react';
import { Fragment } from 'react';
import { cn } from '../lib/cn';
import { EmptyState, ErrorState, Skeleton } from './Feedback';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
  hideBelow?: 'md' | 'lg' | 'xl';
  mobile?: boolean;
}

const hideClasses: Record<NonNullable<DataTableColumn<unknown>['hideBelow']>, string> = {
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
};

export interface DataTableProps<T> {
  caption: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  empty?: ReactNode;
  skeletonRows?: number;
  mobileTitle?: (row: T) => ReactNode;
  actions?: (row: T) => ReactNode;
  actionsHeader?: string;
  onRowClick?: (row: T) => void;
  expandedRowKey?: string | number | null;
  renderExpandedRow?: (row: T) => ReactNode;
}

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  loading = false,
  error = null,
  onRetry,
  empty,
  skeletonRows = 4,
  mobileTitle,
  actions,
  actionsHeader = 'Actions',
  onRowClick,
  expandedRowKey = null,
  renderExpandedRow,
}: DataTableProps<T>) {
  if (error) {
    return <ErrorState message={error} onRetry={onRetry} />;
  }

  if (!loading && rows.length === 0) {
    return (
      <>
        {empty ?? (
          <EmptyState
            title="Nothing here yet"
            description="Records will appear here once they are added."
          />
        )}
      </>
    );
  }

  return (
    <div aria-busy={loading || undefined}>
      <div className="hidden overflow-hidden rounded-panel border border-line bg-surface md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-small">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr className="bg-surface-2">
                {columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className={cn(
                      'px-4 py-2.5 text-micro font-semibold whitespace-nowrap text-ink-muted',
                      column.align === 'right' ? 'text-right' : 'text-left',
                      column.hideBelow && hideClasses[column.hideBelow],
                      column.className,
                    )}
                  >
                    {column.header}
                  </th>
                ))}
                {actions && (
                  <th
                    scope="col"
                    className="px-4 py-2.5 text-right text-micro font-semibold whitespace-nowrap text-ink-muted"
                  >
                    {actionsHeader}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/80">
              {loading
                ? Array.from({ length: skeletonRows }, (_, index) => (
                    <tr key={`skeleton-${index}`}>
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            'px-4 py-3 align-middle',
                            column.hideBelow && hideClasses[column.hideBelow],
                            column.className,
                          )}
                        >
                          <Skeleton
                            className={cn('h-4', column.align === 'right' ? 'ml-auto w-14' : 'w-28')}
                          />
                        </td>
                      ))}
                      {actions && (
                        <td className="px-4 py-3 text-right align-middle">
                          <Skeleton className="ml-auto h-8 w-24" />
                        </td>
                      )}
                    </tr>
                  ))
                : rows.map((row) => {
                    const key = rowKey(row);
                    const expanded = renderExpandedRow && expandedRowKey === key;
                    const colSpan = columns.length + (actions ? 1 : 0);

                    return (
                      <Fragment key={key}>
                        <tr
                          className={cn(
                            onRowClick && 'cursor-pointer',
                            'hover:bg-surface-2/60',
                            expanded && 'bg-surface-2/40',
                          )}
                          onClick={onRowClick ? () => onRowClick(row) : undefined}
                        >
                          {columns.map((column) => (
                            <td
                              key={column.key}
                              className={cn(
                                'px-4 py-3 align-middle text-ink',
                                column.align === 'right' ? 'text-right' : 'text-left',
                                column.hideBelow && hideClasses[column.hideBelow],
                                column.className,
                              )}
                            >
                              {column.cell(row)}
                            </td>
                          ))}
                          {actions && (
                            <td className="px-4 py-3 text-right align-middle">{actions(row)}</td>
                          )}
                        </tr>
                        {expanded && (
                          <tr className="bg-surface-2/30">
                            <td colSpan={colSpan} className="px-4 py-4">
                              {renderExpandedRow(row)}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-3 md:hidden">
        {loading
          ? Array.from({ length: skeletonRows }, (_, index) => (
              <div key={`mobile-skeleton-${index}`} className="rounded-panel border border-line bg-surface p-4">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="mt-3 h-3.5 w-full" />
                <Skeleton className="mt-2 h-3.5 w-4/5" />
              </div>
            ))
          : rows.map((row) => {
              const key = rowKey(row);
              const expanded = renderExpandedRow && expandedRowKey === key;
              const primary = mobileTitle ? mobileTitle(row) : columns[0]?.cell(row);
              const detailColumns = mobileTitle ? columns : columns.slice(1);

              return (
                <article
                  key={key}
                  className={cn(
                    'rounded-panel border border-line bg-surface p-4',
                    expanded && 'border-line-strong bg-surface-2/20',
                  )}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="whitespace-normal break-words text-small font-semibold text-ink">{primary}</div>
                    </div>
                    {actions && <div className="shrink-0">{actions(row)}</div>}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-line pt-3">
                    {detailColumns.map((column) => (
                      <div key={column.key} className="min-w-0">
                        <dt className="text-micro text-ink-muted">{column.header}</dt>
                        <dd className="mt-0.5 whitespace-normal break-words text-small text-ink">{column.cell(row)}</dd>
                      </div>
                    ))}
                  </dl>
                  {expanded && (
                    <div className="mt-4 border-t border-line pt-4">{renderExpandedRow(row)}</div>
                  )}
                </article>
              );
            })}
      </div>
    </div>
  );
}
