'use client';

import { localizeBoardResult, type BoardCopy } from '@/lib/board-copy';

export type BadmintonDayMatch = {
  slug: string;
  title: string;
  homeTeamName: string;
  awayTeamName: string;
  homeGames: number;
  awayGames: number;
  games: Array<{ home: number; away: number }>;
  result: string | null;
  points?: Array<{ side: string; playerName: string | null }>;
};

function clip(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let next = text;
  while (next.length > 1 && ctx.measureText(`${next}…`).width > max) next = next.slice(0, -1);
  return `${next}…`;
}

export function downloadBadmintonDay(name: string, shareSlug: string | null, matches: BadmintonDayMatch[], copy: BoardCopy) {
  const rows = matches.slice(0, 8);
  const height = 220 + Math.max(rows.length, 1) * 130 + 70;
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
  ctx.fillText(copy.session.toUpperCase(), 60, 70);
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
    ctx.fillText(clip(ctx, `${match.homeTeamName}  ${match.homeGames}–${match.awayGames}  ${match.awayTeamName}`, 960), 60, y);
    const line = localizeBoardResult(copy, match.result);
    ctx.fillStyle = '#8ec8e8';
    ctx.font = '500 22px sans-serif';
    if (line) ctx.fillText(clip(ctx, line, 960), 60, y + 34);
    const games = match.games.map((game, index) => `${copy.game} ${index + 1} ${game.home}–${game.away}`).join('    ');
    ctx.fillStyle = '#9fb0c3';
    ctx.font = '500 20px sans-serif';
    ctx.fillText(clip(ctx, games, 960), 60, y + 68);
    y += 130;
  }
  ctx.fillStyle = '#6d8296';
  ctx.font = '500 22px sans-serif';
  ctx.fillText('bracket.arrobin.com', 60, height - 36);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `${(shareSlug || name || 'badminton').replace(/[^\w.-]+/g, '-')}-session.png`;
  link.click();
}
