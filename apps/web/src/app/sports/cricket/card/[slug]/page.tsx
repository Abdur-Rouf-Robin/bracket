'use client';

import { useParams } from 'next/navigation';
import { CricketResultCard } from '@/components/cricket-result-card';

export default function CricketResultCardPage() {
  const params = useParams<{ slug: string }>();
  return <CricketResultCard slug={params.slug} />;
}
