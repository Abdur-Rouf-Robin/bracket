'use client';

'use client';

import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { useBoardCopy } from '@/lib/board-copy';
import { useCricketCopy } from '@/lib/cricket-copy';

export default function BadmintonSportPage() {
  const copy = useBoardCopy();
  const sport = useCricketCopy();
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
        <p className="text-sm uppercase tracking-wide text-[var(--color-accent)]">{sport.badminton}</p>
        <h1 className="font-display mt-2 text-3xl font-bold sm:text-4xl">{copy.rallyTitle}</h1>
        <p className="mt-2 max-w-xl text-[var(--color-muted)]">
          Best of 3 games. Every rally scores a point. A game is first to 21, win by 2, capped at 30.
        </p>
        <Link
          href="/sports/badminton/events"
          className="mt-5 inline-flex min-h-11 items-center rounded-md bg-[var(--color-accent)] px-5 py-2 text-sm font-bold text-[#041018]"
        >
          {copy.scoreboardEvents}
        </Link>
      </main>
    </div>
  );
}
