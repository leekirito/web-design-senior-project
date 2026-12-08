import type { ReactNode } from 'react';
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
            <tbody>
              {loading
                ? Array.from({ length: skeletonRows }, (_, rowIndex) => (
                    <tr key={rowIndex} className="border-t border-line">
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            'px-4 py-3',
                            column.hideBelow && hideClasses[column.hideBelow],
                          )}
                        >
                          <Skeleton className="h-3.5 w-full max-w-32" />
                        </td>
                      ))}
                      {actions && (
                        <td className="px-4 py-3">
                          <Skeleton className="ml-auto h-8 w-16" />
                        </td>
                      )}
                    </tr>
                  ))
                : rows.map((row) => (
                    <tr key={rowKey(row)} className="border-t border-line hover:bg-surface-2/70">
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={cn(
                            'px-4 py-3 align-middle text-ink',
                            column.align === 'right' && 'text-right tabular-nums',
                            column.hideBelow && hideClasses[column.hideBelow],
                            column.className,
                          )}
                        >
                          {column.cell(row)}
                        </td>
                      ))}
                      {actions && <td className="px-4 py-3 text-right">{actions(row)}</td>}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2 md:hidden">
        {loading
          ? Array.from({ length: skeletonRows }, (_, index) => (
              <div key={index} className="rounded-panel border border-line bg-surface p-4">
                <Skeleton className="h-4 w-1/2" />
                <div className="mt-4 flex flex-col gap-2">
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-4/5" />
                  <Skeleton className="h-3 w-3/5" />
                </div>
              </div>
            ))
          : rows.map((row) => (
              <article
                key={rowKey(row)}
                className="rounded-panel border border-line bg-surface p-4"
              >
                {mobileTitle && (
                  <div className="mb-3 text-h3 font-semibold text-ink">{mobileTitle(row)}</div>
                )}
                <dl className="flex flex-col gap-2">
                  {columns
                    .filter((column) => column.mobile !== false)
                    .map((column) => (
                      <div key={column.key} className="flex items-start justify-between gap-4">
                        <dt className="shrink-0 text-micro font-medium text-ink-muted">
                          {column.header}
                        </dt>
                        <dd className="min-w-0 text-right text-small text-ink">
                          {column.cell(row)}
                        </dd>
                      </div>
                    ))}
                </dl>
                {actions && <div className="mt-3 border-t border-line pt-3">{actions(row)}</div>}
              </article>
            ))}
      </div>
    </div>
  );
}
