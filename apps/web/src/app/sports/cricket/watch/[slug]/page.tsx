'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { CricketScoreboardPanel } from '@/components/cricket-scoreboard';
import { useCricketCopy } from '@/lib/cricket-copy';

export default function CricketWatchPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const copy = useCricketCopy();

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-3 py-3 sm:px-4 sm:py-4">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            {copy.watching}
          </p>
          <Link href={`/sports/cricket/card/${slug}`} className="text-xs font-semibold text-[var(--color-accent)]">
            {copy.resultCard}
          </Link>
        </div>
        <CricketScoreboardPanel variant="standalone" slug={slug} editToken="" canEdit={false} />
      </main>
    </div>
  );
}
