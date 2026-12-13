'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { downloadBadmintonDay, type BadmintonDayMatch } from '@/components/badminton-day-poster';
import { LiveListingButton } from '@/components/live-listing-button';
import { SessionPoints } from '@/components/session-points';
import { api } from '@/lib/api';
import { localizeBoardResult, useBoardCopy } from '@/lib/board-copy';

type Day = { id?: string; name: string; shareSlug: string | null; matches: BadmintonDayMatch[] };

export default function BadmintonDayPage() {
  const params = useParams<{ slug: string }>();
  const copy = useBoardCopy();
  const day = useQuery({
    queryKey: ['badminton-day', params.slug],
    queryFn: () => api<Day>(`/badminton/share/${params.slug}`),
    refetchInterval: 8000,
  });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.viewOnly}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="font-display mr-auto text-2xl font-bold">{day.data?.name ?? copy.session}</h1>
          {day.data?.id && <LiveListingButton kind="BADMINTON" targetId={day.data.id} />}
          {day.data && (
            <Button type="button" variant="outline" onClick={() => downloadBadmintonDay(day.data!.name, day.data!.shareSlug, day.data!.matches, copy)}>
              {copy.saveImage}
            </Button>
          )}
        </div>
        {day.data && <SessionPoints matches={day.data.matches} />}
        {day.isLoading && <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loading}</p>}
        {day.error && (
          <p className="mt-4 text-sm text-[var(--color-danger)]">{day.error instanceof Error ? day.error.message : copy.couldNotLoad}</p>
        )}
        <ul className="mt-4 space-y-2">
          {(day.data?.matches ?? []).map((match) => (
            <li key={match.slug} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{match.title}</p>
                <p className="text-sm text-[var(--color-muted)]">
                  {match.homeTeamName} {match.homeGames}–{match.awayGames} {match.awayTeamName}
                  {match.result ? ` · ${localizeBoardResult(copy, match.result)}` : ''}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" asChild>
                <Link href={`/sports/badminton/watch/${match.slug}`}>{copy.watch}</Link>
              </Button>
              <Button type="button" size="sm" variant="outline" asChild>
                <Link href={`/sports/badminton/card/${match.slug}`}>{copy.card}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
