'use client';

import { useParams } from 'next/navigation';
import { BadmintonScoreboard } from '@/components/badminton-scoreboard';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { useBoardCopy } from '@/lib/board-copy';

export default function BadmintonWatchPage() {
  const params = useParams<{ slug: string }>();
  const copy = useBoardCopy();
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-3 py-3 sm:px-4 sm:py-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.watching}</p>
        <BadmintonScoreboard slug={params.slug} editToken="" canEdit={false} />
      </main>
    </div>
  );
}
