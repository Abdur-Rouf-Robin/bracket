'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { downloadFootballDay, type FootballDayMatch } from '@/components/football-day-poster';
import { FootballScorers } from '@/components/football-scorers';
import { LiveListingButton } from '@/components/live-listing-button';
import { OpenCosting } from '@/components/open-costing';
import { RosterEditor } from '@/components/roster-editor';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { localizeBoardResult, useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';

type FootballEvent = {
  id: string;
  name: string;
  slug: string | null;
  shareSlug: string | null;
  roster: Array<{ id: string; name: string }>;
  matches: FootballDayMatch[];
};

export default function FootballEventPage() {
  const params = useParams<{ id: string }>();
  const eventId = params.id;
  const { token, loading } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const [home, setHome] = useState('');
  const [away, setAway] = useState('');
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (!loading && !token) {
      router.replace(`/login?next=/sports/football/events/${eventId}`);
    }
  }, [loading, token, router, eventId]);

  const event = useQuery({
    queryKey: ['football-event', eventId],
    queryFn: () => api<FootballEvent>(`/football/events/${eventId}`, { token }),
    enabled: !!token && !!eventId,
  });

  useEffect(() => {
    const latest = event.data?.matches[0];
    if (!latest || seeded) return;
    setHome(latest.homeTeamName);
    setAway(latest.awayTeamName);
    setSeeded(true);
  }, [event.data, seeded]);

  const start = useMutation({
    mutationFn: () =>
      api<{ slug: string; editToken: string }>(`/football/events/${eventId}/start`, {
        method: 'POST',
        token,
        body: JSON.stringify({ homeTeamName: home.trim(), awayTeamName: away.trim() }),
      }),
    onSuccess: (opened) => {
      localStorage.setItem(`football-edit-${opened.slug}`, opened.editToken);
      router.push(`/sports/football/live/${opened.slug}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function submit(formEvent: FormEvent) {
    formEvent.preventDefault();
    if (!home.trim() || !away.trim()) return;
    start.mutate();
  }

  async function openScore(slug: string) {
    if (!token) return;
    try {
      const opened = await api<{ editToken: string | null }>(`/football/events/by-slug/${slug}`, { token });
      if (opened.editToken) localStorage.setItem(`football-edit-${slug}`, opened.editToken);
      router.push(`/sports/football/live/${slug}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : copy.couldNotOpen);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link href="/sports/football/events" className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
          {copy.backEvents}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="font-display mr-auto text-2xl font-bold">{event.data?.name ?? copy.matchDay}</h1>
          {event.data && (
            <OpenCosting sport="football" boardEventId={event.data.id} name={event.data.name} names={event.data.roster.map((player) => player.name)} />
          )}
          {event.data && <LiveListingButton kind="FOOTBALL" targetId={event.data.id} />}
          {event.data && (
            <Button type="button" variant="outline" onClick={() => downloadFootballDay(event.data!.name, event.data!.shareSlug, event.data!.matches, copy)}>
              {copy.saveImage}
            </Button>
          )}
          {event.data?.shareSlug && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const url = `${window.location.origin}/sports/football/day/${event.data!.shareSlug}`;
                void navigator.clipboard.writeText(url).then(
                  () => toast.success(copy.dayCopied),
                  () => toast.error(copy.dayFailed),
                );
              }}
            >
              {copy.copyDay}
            </Button>
          )}
        </div>
        <form onSubmit={submit} className="mt-4 grid gap-3 rounded-xl border border-[var(--color-line)] p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <Label htmlFor="home-team">{copy.home}</Label>
            <Input id="home-team" value={home} onChange={(e) => setHome(e.target.value)} className="mt-1" maxLength={80} />
          </div>
          <div>
            <Label htmlFor="away-team">{copy.away}</Label>
            <Input id="away-team" value={away} onChange={(e) => setAway(e.target.value)} className="mt-1" maxLength={80} />
          </div>
          <Button type="submit" disabled={start.isPending || !home.trim() || !away.trim()}>
            {start.isPending ? copy.starting : copy.startMatch}
          </Button>
        </form>
        {event.data && <RosterEditor eventId={eventId} players={event.data.roster ?? []} />}
        {event.data && <FootballScorers matches={event.data.matches} />}
        {event.isLoading && <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loading}</p>}
        <ul className="mt-4 space-y-2">
          {(event.data?.matches ?? []).map((match) => (
            <li key={match.slug} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{match.title}</p>
                <p className="text-sm text-[var(--color-muted)]">
                  {match.homeTeamName} {match.homeGoals}–{match.awayGoals} {match.awayTeamName}
                  {match.result ? ` · ${localizeBoardResult(copy, match.result)}` : ''}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => void openScore(match.slug)}>
                {copy.score}
              </Button>
              <Button type="button" size="sm" variant="outline" asChild>
                <Link href={`/sports/football/watch/${match.slug}`}>{copy.watch}</Link>
              </Button>
              <Button type="button" size="sm" variant="outline" asChild>
                <Link href={`/sports/football/card/${match.slug}`}>{copy.card}</Link>
              </Button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
