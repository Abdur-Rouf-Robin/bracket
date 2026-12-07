'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function FreeCricketNewPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/sports/cricket/events');
  }, [router]);
  return <p className="p-6 text-sm text-[var(--color-muted)]">Opening events…</p>;
}
