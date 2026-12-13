'use client';

import { useParams } from 'next/navigation';
import { BadmintonResultCard } from '@/components/badminton-result-card';

export default function BadmintonCardPage() {
  const params = useParams<{ slug: string }>();
  return <BadmintonResultCard slug={params.slug} />;
}
