'use client';

import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import type { RankingEntry } from '@/lib/types-platform';
import { cn } from '@/lib/utils';
import { AppGrid } from '@/components/ui/app-grid';
import { formatDate, initialsOf } from './types';

function rankTone(rank: number | undefined) {
  if (rank === 1) return 'text-amber-300';
  if (rank === 2) return 'text-slate-300';
  if (rank === 3) return 'text-orange-300';
  return 'text-[var(--color-muted)]';
}

export function RankingTable({
  entries,
  onSelect,
  selectedId,
  compact,
}: {
  entries: RankingEntry[];
  onSelect?: (entry: RankingEntry) => void;
  selectedId?: string | null;
  compact?: boolean;
}) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--color-line)] p-8 text-center text-sm text-[var(--color-muted)]">
        No rated players yet. Ratings appear once matches in assigned tournaments are completed.
      </p>
    );
  }

  const columns: ColDef<RankingEntry>[] = [
    {
      headerName: '#',
      minWidth: 64,
      pinned: 'left',
      cellRenderer: (params: ICellRendererParams<RankingEntry>) => (
        <span className={cn('font-mono font-bold', rankTone(params.data?.rank))}>
          {params.data?.rank ?? '—'}
        </span>
      ),
    },
    {
      headerName: 'Player / team',
      minWidth: 180,
      flex: 1,
      pinned: 'left',
      cellRenderer: (params: ICellRendererParams<RankingEntry>) => {
        const e = params.data;
        if (!e) return null;
        const name = e.user?.name ?? e.displayName;
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--color-surface)] text-xs font-bold">
              {e.user?.avatarUrl ? (
                <img src={e.user.avatarUrl} alt="" className="size-full object-cover" />
              ) : (
                initialsOf(name)
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              {e.user?.username && (
                <p className="truncate text-xs text-[var(--color-muted)]">@{e.user.username}</p>
              )}
            </div>
          </div>
        );
      },
    },
    {
      headerName: 'Rating',
      minWidth: 110,
      cellRenderer: (params: ICellRendererParams<RankingEntry>) => {
        const e = params.data;
        if (!e) return null;
        const trend =
          e.rating > e.peakRating - 0.01 ? 'peak' : e.rating < e.peakRating - 50 ? 'down' : 'flat';
        return (
          <span className="inline-flex items-center gap-1 font-mono text-base font-bold">
            {Math.round(e.rating)}
            {trend === 'peak' ? (
              <TrendingUp className="size-3.5 text-[var(--color-ok)]" />
            ) : trend === 'down' ? (
              <TrendingDown className="size-3.5 text-[var(--color-danger)]" />
            ) : (
              <Minus className="size-3.5 text-[var(--color-muted)]" />
            )}
          </span>
        );
      },
    },
    {
      headerName: 'W-L-D',
      minWidth: 100,
      cellRenderer: (params: ICellRendererParams<RankingEntry>) => {
        const e = params.data;
        if (!e) return null;
        return (
          <span className="font-mono text-xs">
            <span className="text-[var(--color-ok)]">{e.wins}</span>-
            <span className="text-[var(--color-danger)]">{e.losses}</span>-
            <span className="text-[var(--color-muted)]">{e.draws}</span>
          </span>
        );
      },
    },
    ...(!compact
      ? ([
          { headerName: 'Matches', field: 'matchesPlayed', minWidth: 100 },
          {
            headerName: 'Peak',
            minWidth: 90,
            valueGetter: (p) => (p.data ? Math.round(p.data.peakRating) : ''),
          },
          {
            headerName: 'Last played',
            minWidth: 130,
            valueGetter: (p) => formatDate(p.data?.lastPlayedAt),
          },
        ] satisfies ColDef<RankingEntry>[])
      : []),
  ];

  return (
    <AppGrid
      rows={entries}
      columns={columns}
      getRowId={(e) => e.id}
      onRowClick={onSelect}
      getRowClass={(e) => (selectedId === e.id ? 'standings-advance-row' : undefined)}
      rowHeight={52}
    />
  );
}

export function RankingTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="panel-card animate-pulse space-y-2 rounded-xl p-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <div className="h-4 w-6 rounded bg-[var(--color-surface)]" />
          <div className="size-8 rounded-full bg-[var(--color-surface)]" />
          <div className="h-4 flex-1 rounded bg-[var(--color-surface)]" />
          <div className="h-4 w-12 rounded bg-[var(--color-surface)]" />
        </div>
      ))}
    </div>
  );
}
