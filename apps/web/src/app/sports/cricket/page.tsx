'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { detectSport } from '@bracket/shared';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { SportTournamentList, type SportTournamentRow } from '@/components/sport-tournament-list';
import { api } from '@/lib/api';
import { createOrUpcomingHref, isPlatformAdmin } from '@/lib/announce';
import { useAuth } from '@/lib/auth';

const PLAYING_METHODS = [
  'Create a Cricket tournament (Round Robin → playoffs preset).',
  'Add teams with full player rosters — required for ball-by-ball scoring.',
  'Generate bracket / fixtures from the manage panel.',
  'Open any match → Cricket scoreboard for per-ball entry.',
  'Track runs, wickets, overs, extras, strike rotation, and fall of wickets.',
  'T20 / ODI formats with automatic target calculation for chase innings.',
  'Final score syncs to tournament standings when both innings complete.',
  'Public scoreboard link for spectators (live updates via WebSocket).',
];

export default function CricketSportPage() {
  const { user } = useAuth();
  const { data = [], isLoading, isError, error } = useQuery({
    queryKey: ['tournaments-browse'],
    queryFn: () => api<SportTournamentRow[]>('/tournaments/browse'),
    retry: 1,
    staleTime: 60_000,
  });

  const cricketTournaments = data.filter(
    (t) => detectSport(t.game?.name) === 'cricket',
  );

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-8">
          <p className="text-sm uppercase tracking-wide text-[var(--color-accent)]">
            Cricket mode
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Ball-by-ball scoreboard</h1>
          <p className="mt-2 max-w-2xl text-[var(--color-muted)]">
            Full cricket scoring — overs, runs per ball, wickets, batting & bowling
            cards, fall of wickets, and live chase targets. Integrated with tournament
            brackets and standings.
          </p>
        </div>

        <div className="mb-10 grid gap-4 md:grid-cols-2">
          <Link
            href="/sports/cricket/events"
            className="gaming-card rounded-xl p-6 transition hover:border-[var(--color-accent)]/50"
          >
            <p className="text-xs uppercase tracking-wide text-[var(--color-accent)]">Free mode</p>
            <h2 className="font-display mt-1 text-xl font-bold">Scoreboard only</h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              No tournament needed. Create a match, score ball-by-ball with run rate, ducks, DLS rain rule, and all-out.
            </p>
            <span className="mt-4 inline-block text-sm font-semibold text-[var(--color-accent)]">
              Open scoreboard events →
            </span>
          </Link>
          <Link
            href={createOrUpcomingHref(user?.role)}
            className="gaming-card rounded-xl p-6 transition hover:border-[var(--color-accent)]/50"
          >
            <p className="text-xs uppercase tracking-wide text-[var(--color-accent)]">Tournament mode</p>
            <h2 className="font-display mt-1 text-xl font-bold">From tournament</h2>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Full league or knockout with standings, brackets, and cricket scoreboard linked to each fixture.
            </p>
            <span className="mt-4 inline-block text-sm font-semibold text-[var(--color-accent)]">
              {isPlatformAdmin(user?.role) ? 'New cricket tournament →' : 'See upcoming tournaments →'}
            </span>
          </Link>
        </div>

        <section className="mb-10 gaming-card rounded-xl p-6">
          <h2 className="font-display text-lg font-bold">How to run a cricket match</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[var(--color-muted)]">
            {PLAYING_METHODS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {isPlatformAdmin(user?.role) && (
            <Link
              href="/tournaments/announce"
              className="mt-5 inline-flex min-h-11 items-center rounded-md bg-[var(--color-accent)] px-5 py-2 text-sm font-bold text-[#041018]"
            >
              New cricket tournament
            </Link>
          )}
        </section>

        <h2 className="font-display mb-4 text-xl font-bold">Cricket tournaments</h2>
        {isLoading && (
          <p className="text-[var(--color-muted)]">Loading public tournaments…</p>
        )}
        {isError && (
          <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900">
            Could not load tournaments: {error instanceof Error ? error.message : 'API unavailable'}.
            You can still use the free scoreboard above.
          </p>
        )}
        {!isLoading && !isError && cricketTournaments.length === 0 && (
          <p className="rounded-xl border border-dashed border-[var(--color-line)] p-8 text-center text-[var(--color-muted)]">
            No public cricket tournaments yet. Create one and select the Cricket game preset.
          </p>
        )}
        <SportTournamentList tournaments={cricketTournaments} manageLabel="Manage matches" />
      </main>
    </div>
  );
}
