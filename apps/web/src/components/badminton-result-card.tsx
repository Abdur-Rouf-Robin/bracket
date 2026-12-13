'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { localizeBoardResult, useBoardCopy } from '@/lib/board-copy';

type Board = {
  slug: string;
  title: string;
  status: string;
  homeTeamName: string;
  awayTeamName: string;
  homeGames: number;
  awayGames: number;
  homePoints: number;
  awayPoints: number;
  gameNumber: number;
  games: Array<{ home: number; away: number }>;
  result: string | null;
};

function clip(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let next = text;
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1);
  return `${next}…`;
}

function downloadPoster(board: Board, labels: { eyebrow: string; line: string; games: string; game: string }) {
  const height = 560 + Math.max(board.games.length, 1) * 48;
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
  ctx.fillText(labels.eyebrow, 60, 70);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 48px sans-serif';
  ctx.fillText(clip(ctx, board.title || `${board.homeTeamName} vs ${board.awayTeamName}`, 960), 60, 140);
  ctx.fillStyle = '#9fb0c3';
  ctx.font = '500 28px sans-serif';
  ctx.fillText(labels.line, 60, 190);

  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 36px sans-serif';
  ctx.fillText(clip(ctx, board.homeTeamName, 700), 60, 280);
  ctx.fillStyle = '#7ee0ff';
  ctx.font = '700 56px sans-serif';
  ctx.fillText(String(board.homeGames), 860, 290);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 36px sans-serif';
  ctx.fillText(clip(ctx, board.awayTeamName, 700), 60, 360);
  ctx.fillStyle = '#7ee0ff';
  ctx.font = '700 56px sans-serif';
  ctx.fillText(String(board.awayGames), 860, 370);

  let y = 450;
  ctx.fillStyle = '#8ec8e8';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(labels.games, 60, y);
  y += 44;
  const games = board.games.length ? board.games : [{ home: board.homePoints, away: board.awayPoints }];
  games.forEach((game, index) => {
    ctx.fillStyle = '#e8eef7';
    ctx.font = '600 26px sans-serif';
    ctx.fillText(`${labels.game} ${index + 1}`, 60, y);
    ctx.fillStyle = '#7ee0ff';
    ctx.fillText(`${game.home}–${game.away}`, 280, y);
    y += 48;
  });
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, height - 36);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${(board.slug || 'badminton').replace(/[^\w.-]+/g, '-')}-result.png`;
  link.click();
}

export function BadmintonResultCard({ slug }: { slug: string }) {
  const copy = useBoardCopy();
  const { data: board, isLoading, error } = useQuery({
    queryKey: ['badminton-match', slug],
    queryFn: () => api<Board>(`/badminton/matches/${slug}`),
    refetchInterval: (query) => (query.state.data?.status === 'LIVE' ? 4000 : false),
  });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-lg px-4 py-6">
        <Link href={`/sports/badminton/watch/${slug}`} className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
          {copy.backWatch}
        </Link>
        {isLoading && <p className="mt-6 text-sm text-[var(--color-muted)]">{copy.loadingCard}</p>}
        {error && (
          <p className="mt-6 text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : copy.matchMissing}
          </p>
        )}
        {board && (
          <article className="mt-4 overflow-hidden rounded-3xl border border-[var(--color-line)] bg-[#07111f] text-[#e8eef7] shadow-[var(--shadow-pop)]">
            <div className="h-1.5 bg-[#12304a]" />
            <div className="space-y-4 p-5 sm:p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#8ec8e8]">{copy.resultCard}</p>
                <h1 className="font-display mt-1 text-2xl font-bold leading-tight">{board.title}</h1>
                <p className="mt-2 text-sm text-[#8ec8e8]">
                  {localizeBoardResult(copy, board.result) || (board.status === 'LIVE' ? `${copy.game} ${board.gameNumber} · ${board.homePoints}–${board.awayPoints}` : copy.matchInProgress)}
                </p>
              </div>
              <ul className="space-y-2">
                <li className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{board.homeTeamName}</span>
                  <span className="font-mono text-2xl text-[#7ee0ff]">{board.homeGames}</span>
                </li>
                <li className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{board.awayTeamName}</span>
                  <span className="font-mono text-2xl text-[#7ee0ff]">{board.awayGames}</span>
                </li>
              </ul>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#9fb0c3]">{copy.games}</h2>
                <ul className="mt-1 space-y-1">
                  {board.games.map((game, index) => (
                    <li key={`${index}-${game.home}-${game.away}`} className="flex justify-between text-sm">
                      <span>{copy.game} {index + 1}</span>
                      <span className="font-mono">
                        {game.home}–{game.away}
                      </span>
                    </li>
                  ))}
                </ul>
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
                void navigator.clipboard.writeText(window.location.href).then(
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
                downloadPoster(board, {
                  eyebrow: copy.resultCard.toUpperCase(),
                  line: localizeBoardResult(copy, board.result) || (board.status === 'LIVE' ? `${copy.game} ${board.gameNumber} · ${board.homePoints}–${board.awayPoints}` : copy.matchInProgress),
                  games: copy.games,
                  game: copy.game,
                })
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
