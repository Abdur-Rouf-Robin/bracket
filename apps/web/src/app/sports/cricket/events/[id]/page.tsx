'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { FreeScoreboardSetup } from '@/components/cricket-event-setup';

type CricketEvent = {
  id: string;
  name: string;
  slug: string | null;
};

export default function CricketEventPage() {
  const params = useParams<{ id: string }>();
  const eventId = params.id;
  const { token, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !token) {
      router.replace(`/login?next=/sports/cricket/events/${eventId}`);
    }
  }, [loading, token, router, eventId]);

  const { data, isLoading, error } = useQuery({
    queryKey: ['cricket-events', eventId],
    queryFn: () => api<CricketEvent>(`/cricket/events/${eventId}`, { token }),
    enabled: !!token,
  });

  useEffect(() => {
    if (!token || !data?.slug) return;
    let cancel = false;
    api<{ slug: string | null; editToken: string | null }>(
      `/cricket/events/${eventId}/resume`,
      { method: 'POST', token },
    )
      .then((opened) => {
        if (cancel || !opened.slug || !opened.editToken) return;
        localStorage.setItem(`cricket-edit-${opened.slug}`, opened.editToken);
        router.replace(`/sports/cricket/live/${opened.slug}`);
      })
      .catch(() => {});
    return () => {
      cancel = true;
    };
  }, [token, data?.slug, eventId, router]);

  if (loading || isLoading || !token || data?.slug) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <SportNav />
        <p className="px-6 py-8 text-sm text-[var(--color-muted)]">Opening scoreboard…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <SportNav />
        <p className="px-6 py-8 text-sm text-[var(--color-danger)]">
          {error instanceof Error ? error.message : 'Event not found'}
        </p>
      </div>
    );
  }

  return <FreeScoreboardSetup eventId={data.id} eventName={data.name} />;
}
