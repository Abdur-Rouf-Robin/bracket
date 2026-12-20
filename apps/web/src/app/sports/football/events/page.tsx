'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { ScoreboardEventActions } from '@/components/scoreboard-event-actions';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { matchCountLine, removeEventAsk, useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';

type FootballEvent = {
  id: string;
  name: string;
  slug: string | null;
  matchCount: number;
  homeTeamName: string | null;
  awayTeamName: string | null;
};

export default function FootballEventsPage() {
  const { token, loading } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');

  useEffect(() => {
    if (!loading && !token) router.replace('/login?next=/sports/football/events');
  }, [loading, token, router]);

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['football-events'],
    queryFn: () => api<FootballEvent[]>('/football/events', { token }),
    enabled: !!token,
  });

  const create = useMutation({
    mutationFn: (eventName: string) =>
      api<FootballEvent>('/football/events', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: eventName }),
      }),
    onSuccess: (event) => {
      setName('');
      toast.success(copy.eventCreated);
      void qc.invalidateQueries({ queryKey: ['football-events'] });
      router.push(`/sports/football/events/${event.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/football/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.eventRemoved);
      void qc.invalidateQueries({ queryKey: ['football-events'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    create.mutate(next);
  }

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <h1 className="font-display mr-auto text-2xl font-bold">{copy.footballEvents}</h1>
          <form onSubmit={submit} className="flex w-full items-center gap-2 sm:w-auto">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.eventName}
              maxLength={60}
              aria-label={copy.eventName}
              className="h-11 min-w-0 flex-1 sm:h-10 sm:w-56 sm:flex-none"
            />
            <Button
              type="submit"
              size="icon"
              aria-label={copy.addEvent}
              title={copy.addEvent}
              disabled={create.isPending || name.trim().length < 1}
            >
              <Plus />
            </Button>
          </form>
        </div>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          {copy.footballList}
        </p>
        {error && (
          <p className="mt-3 text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : copy.couldNotLoad}
          </p>
        )}
        {loading || isLoading || !token ? (
          <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loadingEvents}</p>
        ) : data.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.noEvents}</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((event) => {
              const sides =
                event.homeTeamName && event.awayTeamName
                  ? `${event.homeTeamName} vs ${event.awayTeamName}`
                  : null;
              const subtitle =
                event.matchCount === 0
                  ? copy.noMatches
                  : `${matchCountLine(copy, event.matchCount)}${sides ? ` · ${sides}` : ''}`;
              return (
                <li key={event.id} className="card card-hover flex flex-wrap items-center gap-2 p-3">
                  <Link href={`/sports/football/events/${event.id}`} className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{event.name}</p>
                    <p className="truncate text-xs text-[var(--color-muted)]">{subtitle}</p>
                  </Link>
                  <ScoreboardEventActions
                    kind="FOOTBALL"
                    id={event.id}
                    name={event.name}
                    href={`/sports/football/events/${event.id}`}
                    deleting={remove.isPending}
                    onDelete={() => {
                      if (window.confirm(removeEventAsk(copy, event.name))) {
                        remove.mutate(event.id);
                      }
                    }}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
