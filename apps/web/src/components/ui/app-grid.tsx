'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  colorSchemeDark,
  themeQuartz,
  type ColDef,
  type GetRowIdParams,
  type GridOptions,
  type RowClassParams,
  type RowDragEndEvent,
} from 'ag-grid-community';
import { cn } from '@/lib/utils';

ModuleRegistry.registerModules([AllCommunityModule]);

export function useAppGridTheme() {
  const { resolvedTheme } = useTheme();
  return useMemo(() => {
    const base = themeQuartz.withParams({
      fontFamily: 'inherit',
      fontSize: 13,
      headerFontWeight: 600,
      headerFontSize: 12,
      borderRadius: 12,
      wrapperBorderRadius: 12,
      cellHorizontalPadding: 10,
      backgroundColor: 'var(--color-card)',
      foregroundColor: 'var(--color-ink)',
      headerBackgroundColor: 'var(--color-surface)',
      headerTextColor: 'var(--color-ink)',
      borderColor: 'var(--color-line)',
      oddRowBackgroundColor: 'color-mix(in srgb, var(--color-surface) 45%, transparent)',
      rowHoverColor: 'var(--color-surface)',
      accentColor: 'var(--color-accent)',
      chromeBackgroundColor: 'var(--color-card)',
    });
    return resolvedTheme === 'dark' ? base.withPart(colorSchemeDark) : base;
  }, [resolvedTheme]);
}

export function AppGrid<T extends object>({
  rows,
  columns,
  getRowId,
  emptyMessage = 'Nothing to show yet.',
  loading = false,
  onRowClick,
  rowHeight = 44,
  headerHeight = 42,
  className,
  getRowClass,
  context,
  rowDragManaged,
  onRowDragEnd,
  gridOptions,
}: {
  rows: T[];
  columns: ColDef<T>[];
  getRowId?: (row: T) => string;
  emptyMessage?: ReactNode;
  loading?: boolean;
  onRowClick?: (row: T) => void;
  rowHeight?: number;
  headerHeight?: number;
  className?: string;
  getRowClass?: (row: T) => string | undefined;
  context?: unknown;
  rowDragManaged?: boolean;
  onRowDragEnd?: (event: RowDragEndEvent<T>) => void;
  gridOptions?: Partial<GridOptions<T>>;
}) {
  const theme = useAppGridTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const defaultColDef = useMemo<ColDef<T>>(
    () => ({
      sortable: true,
      resizable: true,
      filter: false,
      width: 120,
      minWidth: 72,
      wrapHeaderText: true,
      autoHeaderHeight: true,
      suppressHeaderMenuButton: true,
    }),
    [],
  );

  return (
    <div className={cn('app-grid w-full max-w-full', className)}>
      <p className="mb-1 text-[11px] text-[var(--color-muted)] sm:hidden">
        Swipe sideways to see every column
      </p>
      {!ready ? <div className="h-40 rounded-xl border border-[var(--color-line)]" /> : null}
      {ready ? <AgGridReact<T>
        theme={theme}
        rowData={rows}
        columnDefs={columns}
        defaultColDef={defaultColDef}
        context={context}
        loading={loading}
        domLayout="autoHeight"
        alwaysShowHorizontalScroll
        suppressColumnVirtualisation
        suppressMovableColumns={false}
        animateRows={false}
        enableCellTextSelection
        ensureDomOrder
        rowHeight={rowHeight}
        headerHeight={headerHeight}
        overlayNoRowsTemplate={typeof emptyMessage === 'string' ? emptyMessage : 'Nothing to show yet.'}
        getRowId={
          getRowId
            ? (params: GetRowIdParams<T>) => getRowId(params.data)
            : undefined
        }
        getRowClass={
          getRowClass
            ? (params: RowClassParams<T>) => (params.data ? getRowClass(params.data) : undefined)
            : undefined
        }
        onRowClicked={
          onRowClick
            ? (event) => {
                const target = event.event?.target;
                if (target instanceof Element && target.closest('button, a, input, select, textarea')) return;
                if (event.data) onRowClick(event.data);
              }
            : undefined
        }
        rowDragManaged={rowDragManaged}
        onRowDragEnd={onRowDragEnd}
        {...gridOptions}
      /> : null}
    </div>
  );
}
