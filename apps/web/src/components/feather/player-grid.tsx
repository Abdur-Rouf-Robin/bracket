'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTheme } from 'next-themes';
import { Check, Eye, Pencil, Trash2 } from 'lucide-react';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  colorSchemeDark,
  themeQuartz,
  type CellEditingStoppedEvent,
  type CellValueChangedEvent,
  type ColDef,
  type GridApi,
  type ICellRendererParams,
  type RowClickedEvent,
} from 'ag-grid-community';
import type { FeatherPlayer } from '@/lib/feather';

ModuleRegistry.registerModules([AllCommunityModule]);

type GridContext = {
  editingId: string | null;
  updating: boolean;
  onView: (row: FeatherPlayer) => void;
  onEdit: (row: FeatherPlayer) => void;
  onUpdate: () => void;
  onDelete: (row: FeatherPlayer) => void;
};

function stop(event: { stopPropagation: () => void }) {
  event.stopPropagation();
}

function IconAction({
  label,
  className,
  disabled,
  onClick,
  children,
}: {
  label: string;
  className: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      className={`inline-flex size-7 items-center justify-center rounded-md disabled:opacity-40 ${className}`}
      onMouseDown={stop}
      onClick={(event) => {
        stop(event);
        onClick();
      }}
    >
      {children}
    </button>
  );
}

function ActionsCell(props: ICellRendererParams<FeatherPlayer, string, GridContext>) {
  const row = props.data;
  const ctx = props.context;
  if (!row || !ctx) return null;
  const editing = ctx.editingId === row.id;
  return (
    <div className="flex items-center gap-0.5">
      <IconAction
        label="View"
        className="text-[var(--color-accent)] hover:bg-[var(--color-surface-hover)]"
        onClick={() => ctx.onView(row)}
      >
        <Eye className="size-3.5" />
      </IconAction>
      <IconAction
        label="Edit"
        className="text-[var(--color-ink)] hover:bg-[var(--color-surface-hover)]"
        onClick={() => ctx.onEdit(row)}
      >
        <Pencil className="size-3.5" />
      </IconAction>
      <IconAction
        label="Update"
        disabled={!editing || ctx.updating}
        className="text-[var(--color-accent)] hover:bg-[var(--color-surface-hover)]"
        onClick={() => ctx.onUpdate()}
      >
        <Check className="size-3.5" />
      </IconAction>
      <IconAction
        label="Delete"
        className="text-[var(--color-danger)] hover:bg-[var(--color-surface-hover)]"
        onClick={() => ctx.onDelete(row)}
      >
        <Trash2 className="size-3.5" />
      </IconAction>
    </div>
  );
}

export function PlayerGrid({
  rows,
  quickFilter,
  renaming,
  onOpen,
  onRename,
  onDelete,
}: {
  rows: FeatherPlayer[];
  quickFilter: string;
  renaming: boolean;
  onOpen: (row: FeatherPlayer) => void;
  onRename: (row: FeatherPlayer, name: string) => void;
  onDelete: (row: FeatherPlayer) => void;
}) {
  const { resolvedTheme } = useTheme();
  const apiRef = useRef<GridApi<FeatherPlayer> | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const theme = useMemo(() => {
    const base = themeQuartz.withParams({
      fontFamily: 'inherit',
      headerFontWeight: 600,
      borderRadius: 12,
      wrapperBorderRadius: 12,
      cellHorizontalPadding: 6,
    });
    return resolvedTheme === 'dark' ? base.withPart(colorSchemeDark) : base;
  }, [resolvedTheme]);

  const context = useMemo<GridContext>(
    () => ({
      editingId,
      updating: renaming,
      onView: onOpen,
      onEdit: (row) => {
        const api = apiRef.current;
        const node = api?.getRowNode(row.id);
        if (!api || node?.rowIndex == null) return;
        setEditingId(row.id);
        api.startEditingCell({ rowIndex: node.rowIndex, colKey: 'name' });
      },
      onUpdate: () => {
        apiRef.current?.stopEditing();
      },
      onDelete,
    }),
    [editingId, onDelete, onOpen, renaming],
  );

  useEffect(() => {
    apiRef.current?.refreshCells({ columns: ['actions'], force: true });
  }, [editingId, renaming]);

  const columnDefs = useMemo<ColDef<FeatherPlayer>[]>(
    () => [
      {
        headerName: '#',
        width: 46,
        maxWidth: 52,
        sortable: false,
        filter: false,
        valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
      },
      {
        headerName: 'Player',
        field: 'name',
        flex: 1,
        minWidth: 96,
        editable: true,
      },
      {
        colId: 'actions',
        headerName: 'Actions',
        width: 128,
        maxWidth: 136,
        pinned: 'right',
        sortable: false,
        filter: false,
        cellRenderer: ActionsCell,
      },
    ],
    [],
  );

  function commit(event: CellValueChangedEvent<FeatherPlayer> | CellEditingStoppedEvent<FeatherPlayer>) {
    setEditingId(null);
    if (!('newValue' in event) || !event.data) return;
    const next = String(event.newValue ?? '').trim();
    const previous = String(event.oldValue ?? '').trim();
    if (!next || next === previous) return;
    onRename(event.data, next);
  }

  return (
    <div className="h-[calc(100dvh-11.5rem)] min-h-[24rem] w-full">
      <AgGridReact<FeatherPlayer>
        theme={theme}
        rowData={rows}
        columnDefs={columnDefs}
        context={context}
        quickFilterText={quickFilter}
        getRowId={(params) => params.data.id}
        pagination
        paginationPageSize={15}
        paginationPageSizeSelector={[15, 30, 50]}
        rowHeight={48}
        headerHeight={44}
        animateRows
        stopEditingWhenCellsLoseFocus={false}
        onGridReady={(event) => {
          apiRef.current = event.api;
        }}
        onCellValueChanged={commit}
        onCellEditingStopped={() => setEditingId(null)}
        onRowClicked={(event: RowClickedEvent<FeatherPlayer>) => {
          const target = event.event?.target;
          if (target instanceof Element && target.closest('button, input, .ag-cell-inline-editing')) return;
          if (editingId) return;
          if (event.data) onOpen(event.data);
        }}
      />
    </div>
  );
}
