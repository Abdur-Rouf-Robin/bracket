'use client';

import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { toast } from 'sonner';
import { CricketScoreboardPanel } from '@/components/cricket-scoreboard';
import { LiveListingButton } from '@/components/live-listing-button';
import { OpenCosting } from '@/components/open-costing';
import { Button } from '@/components/ui/button';
import { AppGrid } from '@/components/ui/app-grid';
import type { ICellRendererParams } from 'ag-grid-community';
import { localizeCricketResult, seriesCount, useCricketCopy } from '@/lib/cricket-copy';
import type {
  SeriesBattingRow,
  SeriesBowlingRow,
  SeriesMatchRow,
  SeriesMvp,
  SeriesSquad,
  SeriesTeamRow,
} from './cricket-series-types';

function clip(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let next = text;
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1);
  return `${next}…`;
}

function downloadSeriesPoster(event: CricketSeriesData, copy: ReturnType<typeof useCricketCopy>) {
  const matches = event.matches.slice(0, 12);
  const rows = event.table;
  const height = 220 + Math.max(rows.length, 1) * 52 + 90 + Math.max(matches.length, 1) * 78 + 80;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#07111f';
  ctx.fillRect(0, 0, 1080, height);
  ctx.fillStyle = '#12304a';
  ctx.fillRect(0, 0, 1080, 10);
  ctx.fillStyle = '#8ec8e8';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(copy.points.toUpperCase(), 60, 70);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 52px sans-serif';
  ctx.fillText(clip(ctx, event.name, 960), 60, 140);

  let y = 200;
  ctx.font = '600 22px sans-serif';
  ctx.fillStyle = '#9fb0c3';
  const cols = [60, 460, 560, 640, 720, 800, 900];
  const heads = [copy.team, copy.played, copy.won, copy.lost, copy.tied, copy.pts, copy.nrr];
  heads.forEach((label, index) => ctx.fillText(label, cols[index]!, y));
  y += 18;
  ctx.strokeStyle = '#1c3348';
  ctx.beginPath();
  ctx.moveTo(60, y);
  ctx.lineTo(1020, y);
  ctx.stroke();
  y += 42;
  if (rows.length === 0) {
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(clip(ctx, copy.pointsEmpty, 960), 60, y);
    y += 52;
  } else {
    for (const row of rows) {
      ctx.fillStyle = '#e8eef7';
      ctx.font = '700 26px sans-serif';
      ctx.fillText(clip(ctx, row.team, 380), 60, y);
      ctx.font = '500 26px sans-serif';
      ctx.fillStyle = '#7ee0ff';
      const values = [
        String(row.played),
        String(row.won),
        String(row.lost),
        String(row.tied),
        String(row.points),
        row.nrr == null ? '—' : row.nrr.toFixed(3),
      ];
      values.forEach((value, index) => ctx.fillText(value, cols[index + 1]!, y));
      y += 52;
    }
  }

  y += 24;
  ctx.fillStyle = '#8ec8e8';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(copy.matches, 60, y);
  y += 48;
  if (matches.length === 0) {
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(seriesCount(copy, 0), 60, y);
  } else {
    for (const match of matches) {
      const home = match.homeTeamName || 'Home';
      const away = match.awayTeamName || 'Away';
      const score = `${match.homeScore || '—'}   ${match.awayScore || '—'}`;
      ctx.fillStyle = '#e8eef7';
      ctx.font = '700 26px sans-serif';
      ctx.fillText(clip(ctx, `${home}  vs  ${away}`, 960), 60, y);
      ctx.fillStyle = '#7ee0ff';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(score, 60, y + 32);
      const line = localizeCricketResult(copy, match.result) || (match.live ? copy.live : '');
      if (line) {
        ctx.fillStyle = '#9fb0c3';
        ctx.font = '500 22px sans-serif';
        ctx.fillText(clip(ctx, line, 500), 520, y + 32);
      }
      y += 78;
    }
  }
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, height - 40);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  const file = (event.shareSlug || event.slug || event.name || 'series').replace(/[^\w.-]+/g, '-');
  link.download = `${file}-series.png`;
  link.click();
}

export type CricketSeriesData = {
  id: string;
  name: string;
  slug: string | null;
  shareSlug?: string | null;
  squad?: SeriesSquad | null;
  matches: SeriesMatchRow[];
  table: SeriesTeamRow[];
  batting: SeriesBattingRow[];
  bowling: SeriesBowlingRow[];
  mvp?: SeriesMvp | null;
};

export function CricketSeries({
  event,
  openingSlug,
  onNewMatch,
  onOpen,
  publicView = false,
}: {
  event: CricketSeriesData;
  openingSlug: string | null;
  onNewMatch?: () => void;
  onOpen?: (slug: string) => void;
  publicView?: boolean;
}) {
  const copy = useCricketCopy();
  const latest = event.matches[0];
  const featured = event.matches.find((match) => match.live) ?? latest ?? null;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        {publicView ? (
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {copy.viewOnly}
          </p>
        ) : (
          <Link href="/sports/cricket/events" className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
            {copy.backEvents}
          </Link>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="font-display mr-auto text-2xl font-bold sm:text-3xl">{event.name}</h1>
          <Button type="button" variant="outline" onClick={() => downloadSeriesPoster(event, copy)}>
            {copy.saveImage}
          </Button>
          {!publicView && event.shareSlug && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const url = `${window.location.origin}/sports/cricket/series/${event.shareSlug}`;
                void navigator.clipboard.writeText(url).then(
                  () => toast.success(copy.seriesCopied),
                  () => toast.error(copy.seriesFailed),
                );
              }}
            >
              {copy.copySeries}
            </Button>
          )}
          {!publicView && (
            <OpenCosting
              sport="cricket"
              boardEventId={event.id}
              name={event.name}
              names={[...(event.squad?.homePlayers ?? []), ...(event.squad?.awayPlayers ?? [])]
                .map((player) => player.name)
                .filter((name) => name.trim() && !/^Player \d+$/.test(name.trim()))}
            />
          )}
          {!publicView && onNewMatch && (
            <Button type="button" onClick={onNewMatch}>
              {copy.newMatch}
            </Button>
          )}
          <LiveListingButton kind="CRICKET" targetId={event.id} />
        </div>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {seriesCount(copy, event.matches.length)}
        </p>

        {publicView && featured && (
          <div className="mt-6">
            <CricketScoreboardPanel variant="standalone" slug={featured.slug} canEdit={false} />
          </div>
        )}

        {event.mvp && (
          <p className="mt-4 text-sm font-semibold">
            {copy.mvp}: {event.mvp.playerName}
            {event.mvp.team ? ` · ${event.mvp.team}` : ''} · {event.mvp.points}
          </p>
        )}

        <section className="mt-6">
          <h2 className="font-display text-lg font-bold">{copy.points}</h2>
          {event.table.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.pointsEmpty}</p>
          ) : (
            <AppGrid<SeriesTeamRow>
              className="mt-2"
              rows={event.table}
              getRowId={(row) => row.team}
              columns={[
                { headerName: copy.team, field: 'team', minWidth: 140, flex: 1, pinned: 'left' },
                { headerName: copy.played, field: 'played', minWidth: 80 },
                { headerName: copy.won, field: 'won', minWidth: 80 },
                { headerName: copy.lost, field: 'lost', minWidth: 80 },
                { headerName: copy.tied, field: 'tied', minWidth: 80 },
                { headerName: copy.pts, field: 'points', minWidth: 80 },
                { headerName: copy.nrr, minWidth: 90, valueGetter: (p) => (p.data?.nrr == null ? '—' : p.data.nrr.toFixed(3)) },
                { headerName: copy.winRrr, minWidth: 100, valueGetter: (p) => (p.data?.winRrr == null ? '—' : p.data.winRrr.toFixed(2)) },
                { headerName: copy.lossRrr, minWidth: 100, valueGetter: (p) => (p.data?.lossRrr == null ? '—' : p.data.lossRrr.toFixed(2)) },
              ]}
            />
          )}
        </section>

        <section className="mt-6">
          <h2 className="font-display text-lg font-bold">{copy.matches}</h2>
          <ul className="mt-2 space-y-2">
            {event.matches.map((match) => (
              <li key={match.slug} className="rounded-xl border border-[var(--color-line)] bg-[var(--color-card)] p-3">
                <div className="flex flex-wrap items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {match.title || `${match.homeTeamName ?? 'Home'} vs ${match.awayTeamName ?? 'Away'}`}
                      {match.live && (
                        <span className="ml-2 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-red-600">
                          {copy.live}
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {match.homeTeamName ?? 'Home'} {match.homeScore ?? '—'}
                      {' · '}
                      {match.awayTeamName ?? 'Away'} {match.awayScore ?? '—'}
                    </p>
                    {match.result && <p className="mt-1 text-sm">{localizeCricketResult(copy, match.result)}</p>}
                    {match.winnerRrr != null && (
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        {copy.winRrr} {match.winnerRrr.toFixed(2)}
                        {' · '}
                        {copy.lossRrr} {match.loserRrr == null ? '—' : match.loserRrr.toFixed(2)}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" asChild>
                      <Link href={`/sports/cricket/live/${match.slug}`}>{copy.watch}</Link>
                    </Button>
                    {!publicView && onOpen && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={openingSlug === match.slug}
                        onClick={() => onOpen(match.slug)}
                      >
                        {openingSlug === match.slug
                          ? copy.opening
                          : match.slug === latest?.slug
                            ? copy.score
                            : copy.open}
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <h2 className="font-display text-lg font-bold">{copy.batting}</h2>
          {event.batting.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.battingEmpty}</p>
          ) : (
            <AppGrid<SeriesBattingRow>
              className="mt-2"
              rows={event.batting}
              getRowId={(row) => `${row.team}-${row.playerName}`}
              rowHeight={52}
              columns={[
                {
                  headerName: copy.player,
                  minWidth: 150,
                  flex: 1,
                  pinned: 'left',
                  cellRenderer: (params: ICellRendererParams<SeriesBattingRow>) =>
                    params.data ? (
                      <span>
                        <span className="font-semibold">{params.data.playerName}</span>
                        <span className="mt-0.5 block text-xs text-[var(--color-muted)]">{params.data.team}</span>
                      </span>
                    ) : null,
                },
                { headerName: copy.inns, field: 'inns', minWidth: 70 },
                { headerName: copy.runs, field: 'runs', minWidth: 70 },
                { headerName: copy.highScore, minWidth: 80, valueGetter: (p) => (p.data ? `${p.data.highScore}${p.data.highScoreNotOut ? '*' : ''}` : '') },
                { headerName: copy.average, minWidth: 90, valueGetter: (p) => (p.data?.average == null ? '—' : p.data.average.toFixed(2)) },
                { headerName: copy.strikeRate, minWidth: 90, valueGetter: (p) => p.data?.strikeRate.toFixed(2) ?? '' },
                { headerName: copy.fours, field: 'fours', minWidth: 70 },
                { headerName: copy.sixes, field: 'sixes', minWidth: 70 },
                { headerName: copy.ducks, field: 'ducks', minWidth: 70 },
              ]}
            />
          )}
        </section>

        <section className="mt-6">
          <h2 className="font-display text-lg font-bold">{copy.bowling}</h2>
          {event.bowling.length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.bowlingEmpty}</p>
          ) : (
            <AppGrid<SeriesBowlingRow>
              className="mt-2"
              rows={event.bowling}
              getRowId={(row) => `${row.team}-${row.playerName}`}
              rowHeight={52}
              columns={[
                {
                  headerName: copy.player,
                  minWidth: 150,
                  flex: 1,
                  pinned: 'left',
                  cellRenderer: (params: ICellRendererParams<SeriesBowlingRow>) =>
                    params.data ? (
                      <span>
                        <span className="font-semibold">{params.data.playerName}</span>
                        <span className="mt-0.5 block text-xs text-[var(--color-muted)]">{params.data.team}</span>
                      </span>
                    ) : null,
                },
                { headerName: copy.overs, field: 'overs', minWidth: 80 },
                { headerName: copy.runs, field: 'runs', minWidth: 70 },
                { headerName: copy.wickets, field: 'wickets', minWidth: 90 },
                { headerName: copy.economy, minWidth: 90, valueGetter: (p) => p.data?.economy.toFixed(2) ?? '' },
              ]}
            />
          )}
        </section>
      </main>
    </div>
  );
}
