'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FootballScoreboard } from '@/components/football-scoreboard';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { useBoardCopy } from '@/lib/board-copy';
import { useCricketCopy } from '@/lib/cricket-copy';

export default function FootballWatchPage() {
  const params = useParams<{ slug: string }>();
  const copy = useBoardCopy();
  const sport = useCricketCopy();
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-3 py-3 sm:px-4 sm:py-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.watching}</p>
          <Link href="/sports/football" className="text-xs font-semibold text-[var(--color-accent)]">
            {sport.football}
          </Link>
        </div>
        <FootballScoreboard slug={params.slug} editToken="" canEdit={false} />
      </main>
    </div>
  );
}
