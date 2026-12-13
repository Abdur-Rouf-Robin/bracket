'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { downloadBadmintonDay, type BadmintonDayMatch } from '@/components/badminton-day-poster';
import { LiveListingButton } from '@/components/live-listing-button';
import { OpenCosting } from '@/components/open-costing';
import { SessionPoints } from '@/components/session-points';
import { RosterEditor } from '@/components/roster-editor';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { localizeBoardResult, useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';

type BadmintonEvent = {
  id: string;
  name: string;
  shareSlug: string | null;
  roster?: Array<{ id: string; name: string }>;
  matches: BadmintonDayMatch[];
};

export default function BadmintonEventPage() {
  const params = useParams<{ id: string }>();
  const eventId = params.id;
  const { token, loading } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const [home, setHome] = useState('');
  const [away, setAway] = useState('');
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (!loading && !token) router.replace(`/login?next=/sports/badminton/events/${eventId}`);
  }, [loading, token, router, eventId]);

  const event = useQuery({
    queryKey: ['badminton-event', eventId],
    queryFn: () => api<BadmintonEvent>(`/badminton/events/${eventId}`, { token }),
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
      api<{ slug: string; editToken: string }>(`/badminton/events/${eventId}/start`, {
        method: 'POST',
        token,
        body: JSON.stringify({ homeTeamName: home.trim(), awayTeamName: away.trim() }),
      }),
    onSuccess: (opened) => {
      localStorage.setItem(`badminton-edit-${opened.slug}`, opened.editToken);
      router.push(`/sports/badminton/live/${opened.slug}`);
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
      const opened = await api<{ editToken: string | null }>(`/badminton/events/by-slug/${slug}`, { token });
      if (opened.editToken) localStorage.setItem(`badminton-edit-${slug}`, opened.editToken);
      router.push(`/sports/badminton/live/${slug}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : copy.couldNotOpen);
    }
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link href="/sports/badminton/events" className="text-sm text-[var(--color-muted)] hover:text-[var(--color-ink)]">
          {copy.backEvents}
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <h1 className="font-display mr-auto text-2xl font-bold">{event.data?.name ?? copy.session}</h1>
          {event.data && <OpenCosting sport="badminton" boardEventId={event.data.id} name={event.data.name} />}
          {event.data && <LiveListingButton kind="BADMINTON" targetId={event.data.id} />}
          {event.data && (
            <Button type="button" variant="outline" onClick={() => downloadBadmintonDay(event.data!.name, event.data!.shareSlug, event.data!.matches, copy)}>
              {copy.saveImage}
            </Button>
          )}
          {event.data?.shareSlug && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const url = `${window.location.origin}/sports/badminton/day/${event.data!.shareSlug}`;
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
            <Label htmlFor="home-side">{copy.sideA}</Label>
            <Input id="home-side" value={home} onChange={(e) => setHome(e.target.value)} className="mt-1" maxLength={80} />
          </div>
          <div>
            <Label htmlFor="away-side">{copy.sideB}</Label>
            <Input id="away-side" value={away} onChange={(e) => setAway(e.target.value)} className="mt-1" maxLength={80} />
          </div>
          <Button type="submit" disabled={start.isPending || !home.trim() || !away.trim()}>
            {start.isPending ? copy.starting : copy.startMatch}
          </Button>
        </form>
        {event.data && <RosterEditor sport="badminton" eventId={eventId} players={event.data.roster ?? []} />}
        {event.data && <SessionPoints matches={event.data.matches} />}
        <ul className="mt-4 space-y-2">
          {(event.data?.matches ?? []).map((match) => (
            <li key={match.slug} className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-line)] p-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{match.title}</p>
                <p className="text-sm text-[var(--color-muted)]">
                  {match.homeTeamName} {match.homeGames}–{match.awayGames} {match.awayTeamName}
                  {match.result ? ` · ${localizeBoardResult(copy, match.result)}` : ''}
                </p>
              </div>
              <Button type="button" size="sm" onClick={() => void openScore(match.slug)}>
                {copy.score}
              </Button>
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
