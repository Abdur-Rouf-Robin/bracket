'use client';

import { scorerLine, scorerRows, useBoardCopy } from '@/lib/board-copy';
import type { FootballDayMatch } from '@/components/football-day-poster';

export function FootballScorers({ matches }: { matches: FootballDayMatch[] }) {
  const copy = useBoardCopy();
  const rows = scorerRows(matches);
  if (rows.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="font-display text-lg font-bold">{copy.scorers}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.map(([name, counts], index) => (
          <li key={name}>
            {index === 0 && (
              <span className="mr-2 text-xs font-bold uppercase tracking-wide">{copy.mvp}</span>
            )}
            {scorerLine(copy, name, counts)}
          </li>
        ))}
      </ul>
    </section>
  );
}
