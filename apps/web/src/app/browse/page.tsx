'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import type { TournamentSearchResponse } from '@bracket/shared';
import { SiteHeader } from '@/components/site-header';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CardSkeleton, TournamentCard } from '@/components/sharing/discovery-card';

const PAGE_SIZE = 48;

/** Every public tournament, with no game-category step. */
export default function BrowsePage() {
  return (
    <Suspense fallback={null}>
      <BrowseInner />
    </Suspense>
  );
}

function BrowseInner() {
  const { user } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(PAGE_SIZE),
    sort: 'newest',
  });
  if (q.trim()) params.set('q', q.trim());

  const { data, isLoading, error } = useQuery({
    queryKey: ['tournament-search', 'all', params.toString()],
    queryFn: () => api<TournamentSearchResponse>(`/discover/search?${params.toString()}`),
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]">
              Tournament
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--color-ink)]">All tournaments</h1>
            <p className="mt-2 max-w-xl text-sm text-[var(--color-muted)]">
              {data ? `${data.total} public tournaments` : 'Every public tournament.'}
            </p>
          </div>
          <Link href={user?.role === 'ADMIN' ? '/tournaments/announce' : '/#upcoming'} className="w-full sm:w-auto">
            <Button className="w-full gap-2 sm:w-auto">
              <Plus className="size-4" /> {user?.role === 'ADMIN' ? 'Announce a tournament' : 'Upcoming tournaments'}
            </Button>
          </Link>
        </div>

        <div className="relative mt-8">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-muted)]" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Search tournaments…"
            className="pl-9"
          />
        </div>

        {error && (
          <p className="mt-6 text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : 'Could not load tournaments'}
          </p>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {isLoading && Array.from({ length: 8 }).map((_, i) => <CardSkeleton key={i} />)}
          {data?.items.map((t) => (
            <TournamentCard key={t.id} t={t} />
          ))}
        </div>

        {!isLoading && data && data.items.length === 0 && (
          <div className="panel-card mt-6 rounded-2xl px-4 py-12 text-center sm:px-6 sm:py-14">
            <p className="text-lg font-semibold text-[var(--color-ink)]">No tournaments found</p>
            <p className="mt-1 text-sm text-[var(--color-muted)]">
              {q ? 'Try a different search.' : 'Be the first to host one.'}
            </p>
            <Link href={user?.role === 'ADMIN' ? '/tournaments/announce' : '/#upcoming'} className="mt-4 inline-block">
              <Button variant="secondary">{user?.role === 'ADMIN' ? 'Announce a tournament' : 'See upcoming tournaments'}</Button>
            </Link>
          </div>
        )}

        {data && totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-3 text-sm">
            <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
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
      </main>
    </div>
  );
}
