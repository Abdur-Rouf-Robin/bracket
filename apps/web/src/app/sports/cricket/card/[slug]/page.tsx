'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';

export default function CricketResultCardPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();

  useEffect(() => {
    router.replace(`/sports/cricket/live/${params.slug}`);
  }, [params.slug, router]);

  return null;
}
