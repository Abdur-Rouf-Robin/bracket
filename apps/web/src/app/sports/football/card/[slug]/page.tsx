'use client';

import { useParams } from 'next/navigation';
import { FootballResultCard } from '@/components/football-result-card';

export default function FootballCardPage() {
  const params = useParams<{ slug: string }>();
  return <FootballResultCard slug={params.slug} />;
}
