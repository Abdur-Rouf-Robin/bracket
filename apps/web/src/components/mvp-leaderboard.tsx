'use client';

import type { TournamentMvpRow } from '@bracket/shared';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { AppGrid } from '@/components/ui/app-grid';
import { compactPinnedWidth, formatPercent } from '@/lib/grid-columns';
import { cocPlayerTotals } from '@/lib/tournament-stats';
import type { Tournament } from '@/lib/types';

type MvpGridRow = TournamentMvpRow & {
  starsEarned: number;
  avgStars: number | null;
  destruction: number | null;
  totalDestruction: number | null;
};

export function MvpLeaderboard({
  rows,
  title = 'Player of the Tournament',
  isCoc = false,
  tournament,
}: {
  rows: TournamentMvpRow[];
  title?: string;
  isCoc?: boolean;
  tournament?: Tournament;
}) {
  if (!rows.length) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        MVP leaderboard appears after match player stats are recorded.
      </p>
    );
  }

  const gridRows: MvpGridRow[] = rows.map((row) => {
    const totals = isCoc
      ? cocPlayerTotals(tournament?.matches ?? [], row.playerId, row.teamId, row.totalGoals)
      : {
          earned: row.totalGoals,
          destruction: null,
          totalDestruction: null,
        };
    const earned = isCoc ? totals.earned || row.totalGoals : row.totalGoals;
    return {
      ...row,
      starsEarned: earned,
      avgStars: row.matchesPlayed
        ? Math.round((earned / row.matchesPlayed) * 100) / 100
        : null,
      destruction:
        totals.destruction ??
        (row.matchesPlayed ? Math.round((row.totalPoints / row.matchesPlayed) * 100) / 100 : null),
      totalDestruction:
        totals.totalDestruction ??
        (isCoc && row.totalPoints ? Math.round(row.totalPoints * 100) / 100 : null),
    };
  });

  const leader = gridRows[0];
  const playerWidth = compactPinnedWidth(gridRows.map((row) => row.playerName));
  const columns: ColDef<MvpGridRow>[] = isCoc
    ? [
        {
          headerName: '#',
          field: 'rank',
          pinned: 'left',
          lockPinned: true,
          width: 48,
          minWidth: 44,
          maxWidth: 52,
          flex: 0,
        },
        {
          headerName: 'Player',
          field: 'playerName',
          pinned: 'left',
          lockPinned: true,
          width: playerWidth,
          minWidth: 72,
          maxWidth: 124,
          flex: 0,
          cellRenderer: (params: ICellRendererParams<MvpGridRow>) => {
            const row = params.data;
            if (!row) return null;
            return (
              <span className="block truncate font-medium" title={row.playerName}>
                {row.playerName}
                {row.rank === 1 && <span className="ml-1 text-[var(--color-warning)]">★</span>}
              </span>
            );
          },
        },
        { headerName: 'Team', field: 'teamName', minWidth: 120, width: 140 },
        { headerName: 'Matches', field: 'matchesPlayed', minWidth: 84, width: 90 },
        { headerName: 'MVP', field: 'mvpAwards', minWidth: 64, width: 72 },
        { headerName: 'Stars Earned', field: 'starsEarned', minWidth: 108, width: 116 },
        {
          headerName: 'Avg stars',
          field: 'avgStars',
          minWidth: 92,
          width: 98,
          valueFormatter: (p) => (p.value == null ? '—' : String(p.value)),
        },
        {
          headerName: 'Avg destruction',
          field: 'destruction',
          minWidth: 120,
          width: 128,
          valueFormatter: (p) => formatPercent(p.value as number | null),
        },
        {
          headerName: 'Total destruction',
          field: 'totalDestruction',
          minWidth: 132,
          width: 140,
          valueFormatter: (p) => formatPercent(p.value as number | null),
        },
      ]
    : [
        { headerName: '#', field: 'rank', minWidth: 56, width: 56 },
        {
          headerName: 'Player',
          field: 'playerName',
          pinned: 'left',
          lockPinned: true,
          width: playerWidth,
          minWidth: 72,
          maxWidth: 140,
          cellRenderer: (params: ICellRendererParams<MvpGridRow>) => {
            const row = params.data;
            if (!row) return null;
            return (
              <span className="font-medium">
                {row.playerName}
                {row.rank === 1 && <span className="ml-1 text-[var(--color-warning)]">★</span>}
              </span>
            );
          },
        },
        { headerName: 'Team', field: 'teamName', minWidth: 130 },
        { headerName: 'MVP', field: 'mvpAwards', minWidth: 80 },
        { headerName: 'Pts', field: 'totalMvpScore', minWidth: 80 },
        { headerName: 'G', field: 'totalGoals', minWidth: 70 },
        { headerName: 'A', field: 'totalAssists', minWidth: 70 },
        { headerName: 'K', field: 'totalKills', minWidth: 70 },
        { headerName: 'D', field: 'totalDeaths', minWidth: 70 },
        {
          headerName: 'Rating',
          minWidth: 90,
          valueGetter: (p) => p.data?.avgRating ?? '—',
        },
      ];

  return (
    <div className="space-y-4">
      {leader && (
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] p-5 text-center">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-warning)]">
            {title}
          </p>
          <p className="font-display text-2xl font-bold text-[var(--color-ink)]">
            {leader.playerName}
          </p>
          <p className="text-sm text-[var(--color-muted)]">{leader.teamName}</p>
          <p className="mt-2 text-xs text-[var(--color-muted)]">
            {leader.mvpAwards} match MVP{leader.mvpAwards === 1 ? '' : 's'}
            {isCoc
              ? ` · ${leader.matchesPlayed} matches · ${leader.starsEarned} stars earned · ${leader.avgStars ?? '—'} avg stars · ${formatPercent(leader.destruction)} avg destruction · ${formatPercent(leader.totalDestruction)} total destruction`
              : ` · ${leader.totalMvpScore} pts · ${leader.matchesPlayed} matches`}
          </p>
        </div>
      )}

      <AppGrid
        rows={gridRows}
        columns={columns}
        getRowId={(row) => row.playerId}
        getRowClass={(row) => (row.rank === 1 ? 'standings-advance-row' : undefined)}
      />
    </div>
  );
}
