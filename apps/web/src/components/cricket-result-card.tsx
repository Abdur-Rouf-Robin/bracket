'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { REALTIME_EVENTS, type CricketScoreboard } from '@bracket/shared';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { localizeCricketResult, localizeDismissal, useCricketCopy } from '@/lib/cricket-copy';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:3001';

type BatterLine = { name: string; text: string; runs: number };
type BowlerLine = { name: string; text: string; wickets: number; runs: number };
type SideLine = { name: string; text: string };

function playingSide(board: CricketScoreboard, teamId: string) {
  const rows = teamId === 'home' ? board.homeRoster : teamId === 'away' ? board.awayRoster : [];
  return (rows ?? []).filter((player) => !player.substitute);
}

function sideLines(board: CricketScoreboard): SideLine[] {
  return (['home', 'away'] as const).map((side) => {
    const inns = board.innings.filter(
      (inn) => !inn.isSuperOver && inn.battingTeamId === side && inn.status !== 'NOT_STARTED',
    );
    const name = side === 'home' ? (board.homeTeamName ?? 'Home') : (board.awayTeamName ?? 'Away');
    return {
      name,
      text: inns.length
        ? inns.map((inn) => `${inn.runs}/${inn.wickets} (${inn.oversDisplay})`).join(' & ')
        : '',
    };
  });
}

function topBatters(board: CricketScoreboard): BatterLine[] {
  const rows = new Map<string, { name: string; runs: number; balls: number; notOut: boolean }>();
  for (const inn of board.innings) {
    if (inn.isSuperOver) continue;
    for (const batter of inn.batting) {
      if (batter.balls <= 0 && batter.runs <= 0 && !batter.isOut) continue;
      const key = batter.playerName.trim().toLowerCase();
      const row = rows.get(key) ?? { name: batter.playerName, runs: 0, balls: 0, notOut: false };
      row.runs += batter.runs;
      row.balls += batter.balls;
      row.notOut = !batter.isOut;
      rows.set(key, row);
    }
  }
  return [...rows.values()]
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 3)
    .map((row) => ({
      name: row.name,
      runs: row.runs,
      text: `${row.runs}${row.notOut ? '*' : ''} (${row.balls})`,
    }));
}

function topBowlers(board: CricketScoreboard): BowlerLine[] {
  const rows = new Map<string, { name: string; runs: number; wickets: number; balls: number }>();
  const size = Math.max(1, board.ballsPerOver || 6);
  for (const inn of board.innings) {
    if (inn.isSuperOver) continue;
    for (const bowler of inn.bowling) {
      if (bowler.legalBalls <= 0 && bowler.wickets <= 0) continue;
      const key = bowler.playerName.trim().toLowerCase();
      const row = rows.get(key) ?? { name: bowler.playerName, runs: 0, wickets: 0, balls: 0 };
      row.runs += bowler.runs;
      row.wickets += bowler.wickets;
      row.balls += bowler.legalBalls;
      rows.set(key, row);
    }
  }
  return [...rows.values()]
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
    .slice(0, 3)
    .map((row) => {
      const overs = Math.floor(row.balls / size);
      const rem = row.balls % size;
      const overText = rem === 0 ? String(overs) : `${overs}.${rem}`;
      return {
        name: row.name,
        wickets: row.wickets,
        runs: row.runs,
        text: `${row.wickets}/${row.runs} (${overText})`,
      };
    });
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

function downloadPoster(
  board: CricketScoreboard,
  sides: SideLine[],
  batters: BatterLine[],
  bowlers: BowlerLine[],
  labels: { result: string; batting: string; bowling: string; noBatting: string; noBowling: string },
) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = Math.max(
    900,
    640 + sides.length * 64 + Math.max(1, batters.length) * 52 + Math.max(1, bowlers.length) * 52,
  );
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#07111f';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#12304a';
  ctx.fillRect(0, 0, canvas.width, 18);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 54px sans-serif';
  const title = board.title || `${board.homeTeamName ?? 'Home'} vs ${board.awayTeamName ?? 'Away'}`;
  let y = 110;
  for (const line of wrapText(ctx, title, 960)) {
    ctx.fillText(line, 60, y);
    y += 64;
  }
  ctx.fillStyle = '#8ec8e8';
  ctx.font = '600 32px sans-serif';
  const result = labels.result;
  y += 10;
  for (const line of wrapText(ctx, result, 960)) {
    ctx.fillText(line, 60, y);
    y += 42;
  }
  y += 30;
  ctx.font = '700 44px sans-serif';
  for (const side of sides) {
    ctx.fillStyle = '#e8eef7';
    ctx.fillText(side.name, 60, y);
    ctx.fillStyle = '#7ee0ff';
    ctx.fillText(side.text, 520, y);
    y += 64;
  }
  y += 24;
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(labels.batting, 60, y);
  y += 48;
  ctx.font = '600 36px sans-serif';
  ctx.fillStyle = '#e8eef7';
  for (const batter of batters) {
    ctx.fillText(batter.name, 60, y);
    ctx.fillText(batter.text, 700, y);
    y += 52;
  }
  if (batters.length === 0) {
    ctx.fillText(labels.noBatting, 60, y);
    y += 52;
  }
  y += 16;
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '700 28px sans-serif';
  ctx.fillText(labels.bowling, 60, y);
  y += 48;
  ctx.font = '600 36px sans-serif';
  ctx.fillStyle = '#e8eef7';
  for (const bowler of bowlers) {
    ctx.fillText(bowler.name, 60, y);
    ctx.fillText(bowler.text, 700, y);
    y += 52;
  }
  if (bowlers.length === 0) {
    ctx.fillText(labels.noBowling, 60, y);
  }
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 24px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, canvas.height - 48);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${(board.slug || 'cricket').replace(/[^\w.-]+/g, '-')}-result.png`;
  link.click();
}

export function CricketResultCard({ slug }: { slug: string }) {
  const copy = useCricketCopy();
  const [inningsId, setInningsId] = useState('');
  const qc = useQueryClient();
  const { data: board, isLoading, error } = useQuery({
    queryKey: ['cricket-standalone', slug],
    queryFn: () => api<CricketScoreboard>(`/cricket/standalone/${slug}`),
  });

  useEffect(() => {
    const roomId = `standalone:${slug}`;
    const s = io(WS_URL, { transports: ['websocket'] });
    const join = () => {
      s.emit('tournament:join', { tournamentId: roomId });
    };
    if (s.connected) join();
    s.on('connect', join);
    const onCricket = (payload: { matchId: string; scoreboard: CricketScoreboard }) => {
      if (payload.matchId === slug) {
        qc.setQueryData(['cricket-standalone', slug], payload.scoreboard);
      }
    };
    s.on(REALTIME_EVENTS.CRICKET_UPDATED, onCricket);
    return () => {
      s.off('connect', join);
      s.off(REALTIME_EVENTS.CRICKET_UPDATED, onCricket);
      if (s.connected) s.emit('tournament:leave', { tournamentId: roomId });
      s.disconnect();
    };
  }, [slug, qc]);

  const inningsChoices = (board?.innings ?? []).filter(
    (inn) => !inn.isSuperOver && inn.status !== 'NOT_STARTED',
  );
  const selected =
    inningsChoices.find((inn) => inn.id === inningsId) ??
    inningsChoices[inningsChoices.length - 1] ??
    null;

  useEffect(() => {
    if (!board) return;
    const choices = board.innings.filter((inn) => !inn.isSuperOver && inn.status !== 'NOT_STARTED');
    if (choices.some((inn) => inn.id === inningsId)) return;
    const last = choices[choices.length - 1];
    if (last) setInningsId(last.id);
  }, [board, inningsId]);

  const sides = board
    ? sideLines(board).map((side) => ({ ...side, text: side.text || copy.yetToBat }))
    : [];
  const batters = board ? topBatters(board) : [];
  const bowlers = board ? topBowlers(board) : [];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-lg px-4 py-6">
        <Link
          href={`/sports/cricket/watch/${slug}`}
          className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]"
        >
          {copy.backWatch}
        </Link>
        {isLoading && <p className="mt-6 text-sm text-[var(--color-muted)]">{copy.loadingCard}</p>}
        {error && (
          <p className="mt-6 text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : 'Scoreboard not found'}
          </p>
        )}
        {board && (
          <article className="mt-4 overflow-hidden rounded-3xl border border-[var(--color-line)] bg-[#07111f] text-[#e8eef7] shadow-[var(--shadow-pop)]">
            <div className="h-1.5 bg-[#12304a]" />
            <div className="space-y-4 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8ec8e8]">{copy.resultCard}</p>
                <h1 className="font-display mt-1 text-2xl font-bold leading-tight">
                  {board.title || `${board.homeTeamName ?? 'Home'} vs ${board.awayTeamName ?? 'Away'}`}
                </h1>
                <p className="mt-2 text-sm text-[#8ec8e8]">
                  {localizeCricketResult(copy, board.matchSummary.result) || copy.matchInProgress}
                </p>
              </div>
              <ul className="space-y-1">
                {sides.map((side) => (
                  <li key={side.name} className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{side.name}</span>
                    <span className="font-mono text-lg text-[#7ee0ff]">{side.text}</span>
                  </li>
                ))}
              </ul>
              {inningsChoices.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {inningsChoices.map((inn) => (
                    <button
                      key={inn.id}
                      type="button"
                      onClick={() => setInningsId(inn.id)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        selected?.id === inn.id ? 'bg-[#7ee0ff] text-[#07111f]' : 'border border-[#23445f] text-[#9fb0c3]'
                      }`}
                    >
                      {copy.innings} {inn.inningsNumber}
                    </button>
                  ))}
                </div>
              )}
              {selected && (
                <p className="font-mono text-sm text-[#7ee0ff]">
                  {selected.battingTeamName} {selected.runs}/{selected.wickets} ({selected.oversDisplay})
                </p>
              )}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#9fb0c3]">{copy.batting}</h2>
                {!selected || (selected.batting.length === 0 && playingSide(board, selected.battingTeamId).length === 0) ? (
                  <p className="mt-1 text-sm text-[#9fb0c3]">{copy.noBattingYet}</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {selected.batting.map((batter) => (
                      <li key={batter.playerId} className="flex justify-between gap-3 text-sm">
                        <span>
                          {batter.playerName}
                          <span className="mt-0.5 block text-[11px] text-[#9fb0c3]">
                            {batter.isOut
                              ? localizeDismissal(copy, batter.dismissal ?? '')
                              : copy.notOut}
                            {` · ${copy.fours} ${batter.fours} · ${copy.sixes} ${batter.sixes} · ${copy.strikeRate} ${batter.strikeRate}`}
                          </span>
                        </span>
                        <span className="font-mono">{batter.runs} ({batter.balls})</span>
                      </li>
                    ))}
                    {playingSide(board, selected.battingTeamId)
                      .filter((player) => !selected.batting.some((row) => row.playerId === player.id))
                      .map((player) => (
                        <li key={player.id} className="flex justify-between gap-3 text-sm text-[#9fb0c3]">
                          <span>
                            {player.name}
                            <span className="mt-0.5 block text-[11px]">
                              {selected.status === 'COMPLETED' ? copy.didNotBat : copy.yetToBat}
                            </span>
                          </span>
                          <span className="font-mono">—</span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#9fb0c3]">{copy.bowling}</h2>
                {!selected || (selected.bowling.length === 0 && playingSide(board, selected.bowlingTeamId).length === 0) ? (
                  <p className="mt-1 text-sm text-[#9fb0c3]">{copy.noBowlingYet}</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {selected.bowling.map((bowler) => (
                      <li key={bowler.playerId} className="flex justify-between gap-3 text-sm">
                        <span>
                          {bowler.playerName}
                          <span className="mt-0.5 block text-[11px] text-[#9fb0c3]">
                            {copy.overs} {bowler.overs} · {copy.economy} {bowler.economy}
                          </span>
                        </span>
                        <span className="font-mono">{bowler.wickets}/{bowler.runs}</span>
                      </li>
                    ))}
                    {playingSide(board, selected.bowlingTeamId)
                      .filter((player) => !selected.bowling.some((row) => row.playerId === player.id))
                      .map((player) => (
                        <li key={player.id} className="flex justify-between gap-3 text-sm text-[#9fb0c3]">
                          <span>
                            {player.name}
                            <span className="mt-0.5 block text-[11px]">
                              {selected.status === 'COMPLETED' ? copy.didNotBowl : copy.yetToBowl}
                            </span>
                          </span>
                          <span className="font-mono">—</span>
                        </li>
                      ))}
                  </ul>
                )}
              </div>
              <p className="text-xs text-[#6d8296]">bracket.arrobin.com</p>
            </div>
          </article>
        )}
        {board && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                const url = window.location.href;
                void navigator.clipboard.writeText(url).then(
                  () => toast.success(copy.cardCopied),
                  () => toast.error(copy.cardFailed),
                );
              }}
            >
              {copy.copyLink}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                downloadPoster(
                  board,
                  sides,
                  selected
                    ? [
                        ...selected.batting.map((batter) => ({
                          name: batter.playerName,
                          runs: batter.runs,
                          text: `${batter.runs} (${batter.balls})`,
                        })),
                        ...playingSide(board, selected.battingTeamId)
                          .filter((player) => !selected.batting.some((row) => row.playerId === player.id))
                          .map((player) => ({
                            name: player.name,
                            runs: 0,
                            text: selected.status === 'COMPLETED' ? copy.didNotBat : copy.yetToBat,
                          })),
                      ]
                    : batters,
                  selected
                    ? [
                        ...selected.bowling.map((bowler) => ({
                          name: bowler.playerName,
                          wickets: bowler.wickets,
                          runs: bowler.runs,
                          text: `${bowler.wickets}/${bowler.runs} (${bowler.overs})`,
                        })),
                        ...playingSide(board, selected.bowlingTeamId)
                          .filter((player) => !selected.bowling.some((row) => row.playerId === player.id))
                          .map((player) => ({
                            name: player.name,
                            wickets: 0,
                            runs: 0,
                            text: selected.status === 'COMPLETED' ? copy.didNotBowl : copy.yetToBowl,
                          })),
                      ]
                    : bowlers,
                  {
                    result: selected
                      ? `${copy.innings} ${selected.inningsNumber} · ${selected.battingTeamName} ${selected.runs}/${selected.wickets} (${selected.oversDisplay})`
                      : localizeCricketResult(copy, board.matchSummary.result) || copy.matchInProgress,
                    batting: copy.batting,
                    bowling: copy.bowling,
                    noBatting: copy.noBattingYet,
                    noBowling: copy.noBowlingYet,
                  },
                )
              }
            >
              {copy.saveImage}
            </Button>
          </div>
        )}
      </main>
    </div>
  );
}
