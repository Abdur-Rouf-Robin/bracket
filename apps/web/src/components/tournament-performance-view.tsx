'use client';

import { profileForGameName, type TournamentMvpRow } from '@bracket/shared';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { MvpLeaderboard } from '@/components/mvp-leaderboard';
import { AppGrid } from '@/components/ui/app-grid';
import { compactPinnedWidth, formatPercent, signedNumber } from '@/lib/grid-columns';
import type { Tournament } from '@/lib/types';
import {
  cocPlayerTotals,
  computeKnockoutStats,
  computeTeamPerformance,
  type KnockoutStatRow,
  type TeamPerformanceRow,
} from '@/lib/tournament-stats';

type PlayerGridRow = TournamentMvpRow & {
  starsEarned: number;
  avgStars: number | null;
  destruction: number | null;
  totalDestruction: number | null;
};

export function PlayerPerformanceTable({
  rows,
  isCoc = false,
  tournament,
}: {
  rows: TournamentMvpRow[];
  isCoc?: boolean;
  tournament?: Tournament;
}) {
  if (!rows.length) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        Player stats appear after match results include player performance.
      </p>
    );
  }

  const gridRows: PlayerGridRow[] = rows.map((row) => {
    const totals = cocPlayerTotals(
      tournament?.matches ?? [],
      row.playerId,
      row.teamId,
      row.totalGoals,
    );
    const earned = totals.earned || row.totalGoals;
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
        (row.totalPoints ? Math.round(row.totalPoints * 100) / 100 : null),
    };
  });
  const playerWidth = compactPinnedWidth(gridRows.map((row) => row.playerName));

  const columns: ColDef<PlayerGridRow>[] = isCoc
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
          cellRenderer: (params: ICellRendererParams<PlayerGridRow>) =>
            params.data ? (
              <span className="block truncate font-medium" title={params.data.playerName}>
                {params.data.playerName}
              </span>
            ) : null,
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
        },
        { headerName: 'Team', field: 'teamName', minWidth: 130 },
        { headerName: 'Matches', field: 'matchesPlayed', minWidth: 100 },
        { headerName: 'MVP', field: 'mvpAwards', minWidth: 80 },
        { headerName: 'Pts', field: 'totalMvpScore', minWidth: 80 },
        { headerName: 'G', field: 'totalGoals', minWidth: 70 },
        { headerName: 'A', field: 'totalAssists', minWidth: 70 },
        { headerName: 'K', field: 'totalKills', minWidth: 70 },
        { headerName: 'D', field: 'totalDeaths', minWidth: 70 },
        { headerName: 'Rating', minWidth: 90, valueGetter: (p) => p.data?.avgRating ?? '—' },
      ];

  return <AppGrid rows={gridRows} columns={columns} getRowId={(row) => row.playerId} />;
}

export function TeamPerformanceTable({
  rows,
  isCoc = false,
}: {
  rows: TeamPerformanceRow[];
  isCoc?: boolean;
}) {
  if (!rows.length) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        Team performance appears after matches are played.
      </p>
    );
  }

  const teamWidth = compactPinnedWidth(rows.map((row) => row.teamName), 108, 168);
  const columns: ColDef<TeamPerformanceRow>[] = isCoc
    ? [
        {
          headerName: 'Team',
          field: 'teamName',
          pinned: 'left',
          lockPinned: true,
          width: teamWidth,
          minWidth: 108,
          maxWidth: 168,
          flex: 0,
        },
        { headerName: 'MVP', field: 'mvpAwards', minWidth: 64, width: 72 },
        { headerName: 'Earned', field: 'goalsFor', minWidth: 78, width: 84 },
        { headerName: 'Conceded', field: 'goalsAgainst', minWidth: 92, width: 98 },
        {
          headerName: 'Dif',
          minWidth: 64,
          width: 70,
          valueGetter: (p) => (p.data ? p.data.goalsFor - p.data.goalsAgainst : 0),
          valueFormatter: (p) => signedNumber(Number(p.value ?? 0)),
        },
        {
          headerName: 'Destruction',
          field: 'destruction',
          minWidth: 108,
          width: 116,
          valueFormatter: (p) => formatPercent(p.value as number | null),
        },
        { headerName: 'Points', field: 'points', minWidth: 78, width: 86 },
      ]
    : [
        { headerName: '#', field: 'rank', minWidth: 56, width: 56 },
        {
          headerName: 'Team',
          field: 'teamName',
          minWidth: 140,
          flex: 1,
          pinned: 'left',
        },
        { headerName: 'P', field: 'played', minWidth: 70 },
        { headerName: 'W', field: 'wins', minWidth: 70 },
        { headerName: 'L', field: 'losses', minWidth: 70 },
        { headerName: 'D', field: 'draws', minWidth: 70 },
        { headerName: 'GF', field: 'goalsFor', minWidth: 80 },
        { headerName: 'GA', field: 'goalsAgainst', minWidth: 80 },
        { headerName: 'Pts', field: 'points', minWidth: 80 },
        { headerName: 'MVP', field: 'mvpAwards', minWidth: 80 },
      ];

  return <AppGrid rows={rows} columns={columns} getRowId={(row) => row.teamId} />;
}

export function KnockoutStatsTable({ rows }: { rows: KnockoutStatRow[] }) {
  if (!rows.length) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        Knockout stats appear once elimination matches are completed.
      </p>
    );
  }

  const columns: ColDef<KnockoutStatRow>[] = [
    { headerName: 'Team', field: 'teamName', minWidth: 150, flex: 1, pinned: 'left' },
    { headerName: 'Placement', field: 'placement', minWidth: 120 },
    { headerName: 'Last round', field: 'lastRoundLabel', minWidth: 130 },
    { headerName: 'W', field: 'wins', minWidth: 70 },
    { headerName: 'L', field: 'losses', minWidth: 70 },
  ];

  return <AppGrid rows={rows} columns={columns} getRowId={(row) => row.teamId} />;
}

export function TournamentStatsSection({
  tournament,
  mvpRows,
  sub,
}: {
  tournament: Tournament;
  mvpRows: TournamentMvpRow[];
  sub: string;
}) {
  const teamRows = computeTeamPerformance(tournament, mvpRows);
  const knockoutRows = computeKnockoutStats(tournament);
  const isCoc = profileForGameName(tournament.game?.name ?? '')?.matchEntry === 'coc-war';

  switch (sub) {
    case 'leaderboard':
      return <MvpLeaderboard rows={mvpRows} isCoc={isCoc} tournament={tournament} />;
    case 'knockout':
      return <KnockoutStatsTable rows={knockoutRows} />;
    case 'teams':
    default:
      return <TeamPerformanceTable rows={teamRows} isCoc={isCoc} />;
  }
}
