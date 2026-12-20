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
import { useAuth } from '@/lib/auth';

type CricketEvent = {
  id: string;
  name: string;
  slug: string | null;
  matchCount: number;
  homeTeamName: string | null;
  awayTeamName: string | null;
};

export default function CricketEventsPage() {
  const { token, loading } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');

  useEffect(() => {
    if (!loading && !token) {
      router.replace('/login?next=/sports/cricket/events');
    }
  }, [loading, token, router]);

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['cricket-events'],
    queryFn: () => api<CricketEvent[]>('/cricket/events', { token }),
    enabled: !!token,
  });

  const create = useMutation({
    mutationFn: (eventName: string) =>
      api<CricketEvent>('/cricket/events', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: eventName }),
      }),
    onSuccess: (event) => {
      setName('');
      toast.success('Event created');
      void qc.invalidateQueries({ queryKey: ['cricket-events'] });
      router.push(`/sports/cricket/events/${event.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/cricket/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Event removed');
      void qc.invalidateQueries({ queryKey: ['cricket-events'] });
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
          <h1 className="font-display mr-auto text-2xl font-bold">Scoreboard events</h1>
          <form onSubmit={submit} className="flex w-full items-center gap-2 sm:w-auto">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Event name"
              maxLength={60}
              aria-label="Event name"
              className="h-11 min-w-0 flex-1 sm:h-10 sm:w-56 sm:flex-none"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Add event"
              title="Add event"
              disabled={create.isPending || name.trim().length < 1}
            >
              <Plus />
            </Button>
          </form>
        </div>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          Name the series, then add matches. Points and player totals stay on the event.
        </p>
        {error && (
          <p className="mt-3 text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : 'Could not load events'}
          </p>
        )}
        {loading || isLoading || !token ? (
          <p className="mt-4 text-sm text-[var(--color-muted)]">Loading events…</p>
        ) : data.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--color-muted)]">No events yet. Type a name and add it.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((event) => {
              const count = event.matchCount ?? (event.slug ? 1 : 0);
              const sides =
                event.homeTeamName && event.awayTeamName
                  ? `${event.homeTeamName} vs ${event.awayTeamName}`
                  : null;
              const subtitle =
                count === 0
                  ? 'No matches yet'
                  : `${count} match${count === 1 ? '' : 'es'}${sides ? ` · ${sides}` : ''}`;
              return (
                <li key={event.id} className="card card-hover flex flex-wrap items-center gap-2 p-3">
                  <Link href={`/sports/cricket/events/${event.id}`} className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{event.name}</p>
                    <p className="truncate text-xs text-[var(--color-muted)]">{subtitle}</p>
                  </Link>
                  <ScoreboardEventActions
                    kind="CRICKET"
                    id={event.id}
                    name={event.name}
                    href={`/sports/cricket/events/${event.id}`}
                    deleting={remove.isPending}
                    onDelete={() => {
                      if (window.confirm(`Remove ${event.name}? Every match in this series is deleted.`)) {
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
