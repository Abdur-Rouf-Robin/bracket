'use client';

import type { BadmintonDayMatch } from '@/components/badminton-day-poster';
import { pointCountLine, useBoardCopy } from '@/lib/board-copy';

export function SessionPoints({ matches }: { matches: BadmintonDayMatch[] }) {
  const copy = useBoardCopy();
  const totals = new Map<string, number>();
  for (const match of matches) {
    for (const point of match.points ?? []) {
      const name = point.playerName?.trim();
      if (!name) continue;
      totals.set(name, (totals.get(name) ?? 0) + 1);
    }
  }
  const rows = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (rows.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="font-display text-lg font-bold">{copy.points}</h2>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.map(([name, count], index) => (
          <li key={name}>
            {index === 0 && (
              <span className="mr-2 text-xs font-bold uppercase tracking-wide">{copy.mvp}</span>
            )}
            {pointCountLine(copy, name, count)}
          </li>
        ))}
      </ul>
    </section>
  );
}
