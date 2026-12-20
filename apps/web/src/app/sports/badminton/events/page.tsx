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

type BadmintonEvent = {
  id: string;
  name: string;
  matchCount: number;
  homeTeamName: string | null;
  awayTeamName: string | null;
};

export default function BadmintonEventsPage() {
  const { token, loading } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');

  useEffect(() => {
    if (!loading && !token) router.replace('/login?next=/sports/badminton/events');
  }, [loading, token, router]);

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['badminton-events'],
    queryFn: () => api<BadmintonEvent[]>('/badminton/events', { token }),
    enabled: !!token,
  });

  const create = useMutation({
    mutationFn: (eventName: string) =>
      api<BadmintonEvent>('/badminton/events', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: eventName }),
      }),
    onSuccess: (event) => {
      toast.success(copy.eventCreated);
      void qc.invalidateQueries({ queryKey: ['badminton-events'] });
      router.push(`/sports/badminton/events/${event.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/badminton/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.eventRemoved);
      void qc.invalidateQueries({ queryKey: ['badminton-events'] });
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
          <h1 className="font-display mr-auto text-2xl font-bold">{copy.badmintonEvents}</h1>
          <form onSubmit={submit} className="flex w-full items-center gap-2 sm:w-auto">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.eventName}
              maxLength={60}
              aria-label={copy.eventName}
              className="h-11 min-w-0 flex-1 sm:h-10 sm:w-56 sm:flex-none"
            />
            <Button type="submit" size="icon" aria-label={copy.addEvent} disabled={create.isPending || !name.trim()}>
              <Plus />
            </Button>
          </form>
        </div>
        <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.badmintonList}</p>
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
            {data.map((event) => (
              <li key={event.id} className="card card-hover flex flex-wrap items-center gap-2 p-3">
                <Link href={`/sports/badminton/events/${event.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{event.name}</p>
                  <p className="truncate text-xs text-[var(--color-muted)]">
                    {event.matchCount === 0
                      ? copy.noMatches
                      : `${matchCountLine(copy, event.matchCount)}${
                          event.homeTeamName && event.awayTeamName
                            ? ` · ${event.homeTeamName} vs ${event.awayTeamName}`
                            : ''
                        }`}
                  </p>
                </Link>
                <ScoreboardEventActions
                  kind="BADMINTON"
                  id={event.id}
                  name={event.name}
                  href={`/sports/badminton/events/${event.id}`}
                  deleting={remove.isPending}
                  onDelete={() => {
                    if (window.confirm(removeEventAsk(copy, event.name))) remove.mutate(event.id);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
