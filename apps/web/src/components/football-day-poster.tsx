'use client';

import { cardBits, localizeBoardResult, scorerLine, scorerRows, type BoardCopy } from '@/lib/board-copy';

export type FootballDayMatch = {
  slug: string;
  title: string;
  homeTeamName: string;
  awayTeamName: string;
  homeGoals: number;
  awayGoals: number;
  homeYellow: number;
  awayYellow: number;
  homeRed: number;
  awayRed: number;
  result: string | null;
  goals: Array<{ kind: string; side: string; playerName: string | null }>;
  cards?: Array<{ kind: string; side: string; playerName: string | null }>;
};

function clip(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let next = text;
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1);
  return `${next}…`;
}

export function downloadFootballDay(name: string, shareSlug: string | null, matches: FootballDayMatch[], copy: BoardCopy) {
  const rows = matches.slice(0, 8);
  const scorers = scorerRows(rows);
  const scorerHeight = scorers.length ? 48 + scorers.length * 32 : 0;
  const height = 220 + Math.max(rows.length, 1) * 150 + scorerHeight + 70;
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
  ctx.fillText(copy.matchDay.toUpperCase(), 60, 70);
  ctx.fillStyle = '#e8eef7';
  ctx.font = '700 48px sans-serif';
  ctx.fillText(clip(ctx, name, 960), 60, 140);
  let y = 200;
  if (rows.length === 0) {
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 24px sans-serif';
    ctx.fillText(copy.noMatches, 60, y);
  }
  for (const match of rows) {
    ctx.fillStyle = '#e8eef7';
    ctx.font = '700 28px sans-serif';
    ctx.fillText(clip(ctx, `${match.homeTeamName}  ${match.homeGoals}–${match.awayGoals}  ${match.awayTeamName}`, 960), 60, y);
    const line = localizeBoardResult(copy, match.result);
    if (line) {
      ctx.fillStyle = '#8ec8e8';
      ctx.font = '500 22px sans-serif';
      ctx.fillText(clip(ctx, line, 960), 60, y + 32);
    }
    const cards = [
      cardBits(copy, match.homeYellow, match.homeRed) ? `${match.homeTeamName} ${cardBits(copy, match.homeYellow, match.homeRed)}` : '',
      cardBits(copy, match.awayYellow, match.awayRed) ? `${match.awayTeamName} ${cardBits(copy, match.awayYellow, match.awayRed)}` : '',
    ].filter(Boolean).join('   ');
    const goals = match.goals
      .slice(0, 6)
      .map((goal) => `${goal.kind === 'OWN_GOAL' ? copy.ownGoal : copy.goal}${goal.playerName ? ` ${goal.playerName}` : ''}`)
      .join('   ');
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(clip(ctx, goals || copy.noGoals, 960), 60, y + 64);
    if (cards) ctx.fillText(clip(ctx, cards, 960), 60, y + 94);
    y += 150;
  }
  if (scorers.length) {
    ctx.fillStyle = '#8ec8e8';
    ctx.font = '600 22px sans-serif';
    ctx.fillText(copy.scorers.toUpperCase(), 60, y);
    y += 36;
    ctx.fillStyle = '#e8eef7';
    ctx.font = '500 22px sans-serif';
    for (const [player, counts] of scorers) {
      ctx.fillText(clip(ctx, scorerLine(copy, player, counts), 960), 60, y);
      y += 32;
    }
  }
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, height - 36);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${(shareSlug || name || 'football').replace(/[^\w.-]+/g, '-')}-day.png`;
  link.click();
}
