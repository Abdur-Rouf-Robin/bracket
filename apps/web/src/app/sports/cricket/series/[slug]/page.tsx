'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { CricketSeries, type CricketSeriesData } from '@/components/cricket-series';
import { api } from '@/lib/api';
import { useCricketCopy } from '@/lib/cricket-copy';

export default function PublicCricketSeriesPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const copy = useCricketCopy();
  const { data, isLoading, error } = useQuery({
    queryKey: ['cricket-series', slug],
    queryFn: () =>
      api<Omit<CricketSeriesData, 'id' | 'slug'>>(`/cricket/series/${slug}`),
    refetchInterval: 10000,
  });

  if (isLoading) {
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
          {error instanceof Error ? error.message : copy.seriesMissing}
        </p>
      </div>
    );
  }

  return (
    <CricketSeries
      publicView
      openingSlug={null}
      event={{ id: slug, slug: null, shareSlug: slug, ...data }}
    />
  );
}
