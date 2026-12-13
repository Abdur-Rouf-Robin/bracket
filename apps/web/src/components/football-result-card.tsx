'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { cardBits, localizeBoardResult, useBoardCopy } from '@/lib/board-copy';

type Kind = 'GOAL' | 'OWN_GOAL' | 'YELLOW' | 'RED';
type Side = 'home' | 'away';

type Board = {
  slug: string;
  title: string;
  status: string;
  homeTeamName: string;
  awayTeamName: string;
  homeGoals: number;
  awayGoals: number;
  homeYellow: number;
  awayYellow: number;
  homeRed: number;
  awayRed: number;
  result: string | null;
  actions: Array<{ id: string; kind: Kind; side: Side; playerName: string | null }>;
};

function clip(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let next = text;
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1);
  return `${next}…`;
}

function cardText(yellow: number, red: number, yellowWord: string, redWord: string) {
  const parts = [];
  if (yellow) parts.push(`${yellow} ${yellowWord}`);
  if (red) parts.push(`${red} ${redWord}`);
  return parts.join(', ') || '—';
}

function downloadPoster(
  board: Board,
  labels: { eyebrow: string; line: string; goals: string; noGoals: string; cards: string; goal: string; ownGoal: string; yellow: string; red: string },
) {
  const goals = [...board.actions].reverse().filter((action) => action.kind === 'GOAL' || action.kind === 'OWN_GOAL').slice(0, 12);
  const height = 620 + Math.max(goals.length, 1) * 42;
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
  ctx.fillText(clip(ctx, board.homeTeamName, 620), 60, 280);
  ctx.fillStyle = '#7ee0ff';
  ctx.font = '700 64px sans-serif';
  ctx.fillText(String(board.homeGoals), 860, 290);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 36px sans-serif';
  ctx.fillText(clip(ctx, board.awayTeamName, 620), 60, 370);
  ctx.fillStyle = '#7ee0ff';
  ctx.font = '700 64px sans-serif';
  ctx.fillText(String(board.awayGoals), 860, 380);

  ctx.fillStyle = '#9fb0c3';
  ctx.font = '500 22px sans-serif';
  ctx.fillText(`${labels.cards}  ${board.homeTeamName}: ${cardText(board.homeYellow, board.homeRed, labels.yellow, labels.red)}`, 60, 440);
  ctx.fillText(`${board.awayTeamName}: ${cardText(board.awayYellow, board.awayRed, labels.yellow, labels.red)}`, 60, 474);

  let y = 540;
  ctx.fillStyle = '#8ec8e8';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(labels.goals, 60, y);
  y += 40;
  if (goals.length === 0) {
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(labels.noGoals, 60, y);
  } else {
    for (const goal of goals) {
      const side = goal.side === 'home' ? board.homeTeamName : board.awayTeamName;
      const who = goal.playerName ? `${goal.playerName} · ${side}` : side;
      ctx.fillStyle = '#e8eef7';
      ctx.font = '600 24px sans-serif';
      ctx.fillText(clip(ctx, `${goal.kind === 'OWN_GOAL' ? labels.ownGoal : labels.goal}  ${who}`, 960), 60, y);
      y += 42;
    }
  }
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, height - 36);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${(board.slug || 'football').replace(/[^\w.-]+/g, '-')}-result.png`;
  link.click();
}

export function FootballResultCard({ slug }: { slug: string }) {
  const copy = useBoardCopy();
  const { data: board, isLoading, error } = useQuery({
    queryKey: ['football-match', slug],
    queryFn: () => api<Board>(`/football/matches/${slug}`),
    refetchInterval: (query) => (query.state.data?.status === 'LIVE' ? 4000 : false),
  });
  const goals = [...(board?.actions ?? [])]
    .reverse()
    .filter((action) => action.kind === 'GOAL' || action.kind === 'OWN_GOAL');

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-lg px-4 py-6">
        <Link href={`/sports/football/watch/${slug}`} className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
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
                <p className="mt-2 text-sm text-[#8ec8e8]">{localizeBoardResult(copy, board.result) || (board.status === 'LIVE' ? copy.live : copy.matchInProgress)}</p>
              </div>
              <ul className="space-y-2">
                <li className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{board.homeTeamName}</span>
                  <span className="font-mono text-2xl text-[#7ee0ff]">{board.homeGoals}</span>
                </li>
                <li className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">{board.awayTeamName}</span>
                  <span className="font-mono text-2xl text-[#7ee0ff]">{board.awayGoals}</span>
                </li>
              </ul>
              <p className="text-sm text-[#9fb0c3]">
                {copy.cardsWord} · {board.homeTeamName} {cardBits(copy, board.homeYellow, board.homeRed) || '—'} · {board.awayTeamName}{' '}
                {cardBits(copy, board.awayYellow, board.awayRed) || '—'}
              </p>
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#9fb0c3]">{copy.goals}</h2>
                {goals.length === 0 ? (
                  <p className="mt-1 text-sm text-[#9fb0c3]">{copy.noGoals}</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {goals.map((goal) => (
                      <li key={goal.id} className="flex justify-between gap-3 text-sm">
                        <span>{goal.playerName || (goal.side === 'home' ? board.homeTeamName : board.awayTeamName)}</span>
                        <span className="text-[#9fb0c3]">{goal.kind === 'OWN_GOAL' ? copy.ownGoal : copy.goal}</span>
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
                  line: localizeBoardResult(copy, board.result) || (board.status === 'LIVE' ? copy.live : copy.matchInProgress),
                  goals: copy.goals,
                  noGoals: copy.noGoals,
                  cards: copy.cardsWord,
                  goal: copy.goal,
                  ownGoal: copy.ownGoal,
                  yellow: copy.yellow,
                  red: copy.red,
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
