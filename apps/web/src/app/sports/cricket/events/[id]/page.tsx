'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { FreeScoreboardSetup } from '@/components/cricket-event-setup';
import { CricketSeries, type CricketSeriesData } from '@/components/cricket-series';
import { useCricketCopy } from '@/lib/cricket-copy';

export default function CricketEventPage() {
  const params = useParams<{ id: string }>();
  const eventId = params.id;
  const { token, loading } = useAuth();
  const router = useRouter();
  const copy = useCricketCopy();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (new URLSearchParams(window.location.search).get('new') === '1') setAdding(true);
  }, []);
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !token) {
      router.replace(`/login?next=/sports/cricket/events/${eventId}`);
    }
  }, [loading, token, router, eventId]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['cricket-events', eventId],
    queryFn: () => api<CricketSeriesData>(`/cricket/events/${eventId}`, { token }),
    enabled: !!token,
  });

  async function openMatch(slug: string) {
    if (!token) return;
    setOpeningSlug(slug);
    try {
      const opened = await api<{ editToken: string | null }>(
        `/cricket/events/by-slug/${slug}`,
        { token },
      );
      if (opened.editToken) {
        localStorage.setItem(`cricket-edit-${slug}`, opened.editToken);
      }
      router.push(`/sports/cricket/live/${slug}`);
    } catch {
      setOpeningSlug(null);
    }
  }

  if (loading || isLoading || !token) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <SportNav />
        <p className="px-4 py-6 sm:px-6 sm:py-8 text-sm text-[var(--color-muted)]">{copy.loadingSeries}</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <SportNav />
        <p className="px-4 py-6 sm:px-6 sm:py-8 text-sm text-[var(--color-danger)]">
          {error instanceof Error ? error.message : 'Event not found'}
        </p>
      </div>
    );
  }

  if (data.matches.length === 0 || adding) {
    const latest = data.matches[0];
    return (
      <FreeScoreboardSetup
        eventId={data.id}
        eventName={data.name}
        initialHome={latest?.homeTeamName}
        initialAway={latest?.awayTeamName}
        initialSquad={data.squad}
        onCancel={data.matches.length > 0 ? () => setAdding(false) : undefined}
      />
    );
  }

  return (
    <CricketSeries
      event={data}
      openingSlug={openingSlug}
      onNewMatch={() => setAdding(true)}
      onOpen={(slug) => {
        void openMatch(slug);
      }}
    />
  );
}
