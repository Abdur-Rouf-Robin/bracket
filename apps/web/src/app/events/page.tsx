'use client';

import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarPlus, Pencil, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { sportKeyOf, type CatalogGame } from '@/components/game-picker';
import { ScoreboardEventActions } from '@/components/scoreboard-event-actions';
import { SiteHeader } from '@/components/site-header';
import { LiveListingButton } from '@/components/live-listing-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { EventCard, EventCardSkeleton } from '@/components/event/event-card';
import type { EventListItem, EventListResponse } from '@/components/event/event-types';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 24;

function canChangeEvent(user: { id: string; role?: string } | null, event: EventListItem) {
  return !!user && (user.role === 'ADMIN' || event.ownerId === user.id);
}

export default function EventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsInner />
    </Suspense>
  );
}

function EventsInner() {
  const { user, token } = useAuth();
  const qc = useQueryClient();
  const game = useSearchParams().get('game');
  const [q, setQ] = useState('');
  const [upcoming, setUpcoming] = useState(false);
  const [page, setPage] = useState(1);
  const [pendingDelete, setPendingDelete] = useState<EventListItem | null>(null);

  const remove = useMutation({
    mutationFn: (event: EventListItem) => api(`/events/${event.id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Event deleted');
      setPendingDelete(null);
      void qc.invalidateQueries({ queryKey: ['events'] });
      void qc.invalidateQueries({ queryKey: ['events-mine'] });
      void qc.invalidateQueries({ queryKey: ['events', 'mine'] });
      void qc.invalidateQueries({ queryKey: ['live-listings'] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not delete event'),
  });

  function eventActions(event: EventListItem) {
    if (!canChangeEvent(user, event)) return undefined;
    return (
      <>
        <LiveListingButton kind="EVENT" targetId={event.id} />
        <Button size="icon-sm" variant="outline" asChild>
          <Link href={`/e/${event.slug}/manage`} aria-label={`Edit ${event.name}`} title="Edit">
            <Pencil />
          </Link>
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
          aria-label={`Delete ${event.name}`}
          title="Delete"
          onClick={() => setPendingDelete(event)}
        >
          <Trash2 />
        </Button>
      </>
    );
  }

  const params = new URLSearchParams();
  if (q.trim()) params.set('q', q.trim());
  if (upcoming) params.set('upcoming', '1');
  if (game && game !== 'all') params.set('game', game);
  params.set('page', String(page));
  params.set('pageSize', String(PAGE_SIZE));

  const { data, isLoading, isError } = useQuery({
    queryKey: ['events', params.toString()],
    queryFn: () => api<EventListResponse>(`/events?${params.toString()}`),
  });

  const { data: games = [] } = useQuery({
    queryKey: ['games'],
    queryFn: () => api<CatalogGame[]>('/games'),
    enabled: !!game && game !== 'all',
  });
  const selected = games.find((item) => item.id === game);
  const sport = sportKeyOf(selected?.name);
  const sportKind = sport === 'cricket' ? 'CRICKET' : sport === 'football' ? 'FOOTBALL' : sport === 'badminton' ? 'BADMINTON' : null;

  const removeSport = useMutation({
    mutationFn: (id: string) => api(`/${sport ?? 'cricket'}/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Event removed');
      void qc.invalidateQueries({ queryKey: ['sport-events', sport] });
    },
    onError: (err: Error) => toast.error(err.message || 'Could not delete event'),
  });

  const { data: sportEvents = [] } = useQuery({
    queryKey: ['sport-events', sport, token],
    enabled: !!sport && !!token,
    queryFn: () =>
      api<Array<{ id: string; name: string; slug: string | null; matchCount?: number; homeTeamName: string | null; awayTeamName: string | null }>>(
        `/${sport}/events`,
        { token },
      ),
  });

  const { data: mine } = useQuery({
    queryKey: ['events-mine'],
    enabled: !!token,
    queryFn: () => api<EventListItem[]>('/events/mine', { token }),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]">
              Events
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--color-ink)]">All events</h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--color-muted)]">
              LANs, conventions and online festivals — one hub for every bracket, ticket and
              stream.
            </p>
          </div>
          <Link href={user ? '/events/new' : '/login'}>
            <Button className="gap-2">
              <CalendarPlus className="size-4" /> Create an event
            </Button>
          </Link>
        </div>

        {sport && sportKind && (
          <section className="mt-10">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-[var(--color-ink)]">
                {selected?.name} scoring events
              </h2>
              <Link href={`/sports/${sport}/events`} className="text-sm font-semibold text-[var(--color-accent)] hover:underline">
                Open full list
              </Link>
            </div>
            {!token ? (
              <p className="text-sm text-[var(--color-muted)]">
                <Link href={`/login?next=/events?game=${encodeURIComponent(game ?? '')}`} className="text-[var(--color-accent)] underline">
                  Sign in
                </Link>{' '}
                to see the events you score.
              </p>
            ) : sportEvents.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">No scoring events yet.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sportEvents.map((event) => (
                  <li key={event.id} className="card flex flex-wrap items-center gap-2 p-3">
                    <Link href={`/sports/${sport}/events/${event.id}`} className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{event.name}</p>
                      <p className="truncate text-xs text-[var(--color-muted)]">
                        {event.matchCount ?? 0} matches
                        {event.homeTeamName && event.awayTeamName ? ` · ${event.homeTeamName} vs ${event.awayTeamName}` : ''}
                      </p>
                    </Link>
                    <ScoreboardEventActions
                      kind={sportKind}
                      id={event.id}
                      name={event.name}
                      href={`/sports/${sport}/events/${event.id}`}
                      deleting={removeSport.isPending}
                      onDelete={() => {
                        if (window.confirm(`Remove ${event.name}?`)) removeSport.mutate(event.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {user && mine && mine.length > 0 && (
          <section className="mt-10">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--color-ink)]">Your events</h2>
              <span className="text-xs text-[var(--color-muted)]">{mine.length} total</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {mine.slice(0, 8).map((e) => (
                <EventCard key={e.id} event={e} href={`/e/${e.slug}/manage`} manage actions={eventActions(e)} />
              ))}
            </div>
          </section>
        )}

        <section className="mt-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-muted)]" />
              <Input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="Search events, venues…"
                className="pl-9"
              />
            </div>
            <div className="inline-flex overflow-hidden rounded-md border border-[var(--color-line)] text-sm">
              <button
                type="button"
                onClick={() => {
                  setUpcoming(true);
                  setPage(1);
                }}
                className={cn(
                  'inline-flex min-h-11 items-center px-4 py-2 transition',
                  upcoming
                    ? 'bg-[var(--color-accent)] font-semibold text-[#041018]'
                    : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]',
                )}
              >
                Upcoming
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpcoming(false);
                  setPage(1);
                }}
                className={cn(
                  'inline-flex min-h-11 items-center px-4 py-2 transition',
                  !upcoming
                    ? 'bg-[var(--color-accent)] font-semibold text-[#041018]'
                    : 'bg-[var(--color-surface)] text-[var(--color-muted)] hover:text-[var(--color-ink)]',
                )}
              >
                All
              </button>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {isLoading &&
              Array.from({ length: 8 }).map((_, i) => <EventCardSkeleton key={i} />)}
            {data?.items.map((e) => (
              <EventCard key={e.id} event={e} actions={eventActions(e)} />
            ))}
          </div>

          {isError && (
            <p className="mt-6 text-sm text-[var(--color-danger)]">
              Could not load events. Is the API running?
            </p>
          )}

          {!isLoading && data && data.items.length === 0 && (
            <div className="panel-card mt-6 rounded-2xl px-4 py-12 text-center sm:px-6 sm:py-14">
              <p className="text-lg font-semibold text-[var(--color-ink)]">No events found</p>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                {q ? 'Try a different search.' : upcoming ? 'Nothing upcoming yet — check "All".' : 'Be the first to host one.'}
              </p>
              <Link href={user ? '/events/new' : '/login'} className="mt-4 inline-block">
                <Button variant="secondary">Create an event</Button>
              </Link>
            </div>
          )}

          {data && totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3 text-sm">
              <Button
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <span className="text-[var(--color-muted)]">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          )}
        </section>
      </main>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && !remove.isPending && setPendingDelete(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>Delete “{pendingDelete?.name}”?</DialogTitle>
            <DialogDescription>
              This removes the event page. Tournaments inside it stay, but they are no longer grouped under this event.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPendingDelete(null)} disabled={remove.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => pendingDelete && remove.mutate(pendingDelete)}
            >
              <Trash2 /> Delete event
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
