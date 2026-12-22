'use client';

import { useMemo, type ReactNode } from 'react';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { AppGrid } from './app-grid';
import { Skeleton } from './skeleton';

export type Column<T> = {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  align?: 'left' | 'right' | 'center';
  hideBelow?: 'sm' | 'md' | 'lg';
};

export function DataTable<T extends object>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyMessage = 'Nothing to show yet.',
  className,
  dense = false,
  onRowClick,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  emptyMessage?: ReactNode;
  className?: string;
  dense?: boolean;
  onRowClick?: (row: T) => void;
}) {
  const columnDefs = useMemo<ColDef<T>[]>(
    () =>
      columns.map((column) => ({
        colId: column.id,
        headerName: typeof column.header === 'string' ? column.header : column.id,
        minWidth: column.id === 'actions' ? 96 : 110,
        flex: column.id === 'actions' ? 0 : 1,
        sortable: column.id !== 'actions',
        cellRenderer: (params: ICellRendererParams<T>) =>
          params.data ? column.cell(params.data) : null,
        cellStyle: {
          display: 'flex',
          alignItems: 'center',
          justifyContent:
            column.align === 'right' ? 'flex-end' : column.align === 'center' ? 'center' : 'flex-start',
        },
      })),
    [columns],
  );

  if (loading) {
    return (
      <div className={className}>
        <div className="space-y-2 rounded-xl border border-[var(--color-line)] p-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <AppGrid
      className={className}
      rows={rows}
      columns={columnDefs}
      getRowId={rowKey}
      emptyMessage={emptyMessage}
      onRowClick={onRowClick}
      rowHeight={dense ? 40 : 48}
    />
  );
}
