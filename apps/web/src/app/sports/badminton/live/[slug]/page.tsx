'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BadmintonScoreboard } from '@/components/badminton-scoreboard';
import { SiteHeader } from '@/components/site-header';
import { SportNav } from '@/components/sport-nav';
import { api } from '@/lib/api';
import { useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';

export default function BadmintonLivePage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const [editToken, setEditToken] = useState('');

  useEffect(() => {
    const stored = localStorage.getItem(`badminton-edit-${slug}`);
    if (stored) {
      setEditToken(stored);
      return;
    }
    if (!token) return;
    api<{ editToken: string | null }>(`/badminton/events/by-slug/${slug}`, { token })
      .then((opened) => {
        if (!opened.editToken) return;
        localStorage.setItem(`badminton-edit-${slug}`, opened.editToken);
        setEditToken(opened.editToken);
      })
      .catch(() => {});
  }, [slug, token]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <SportNav />
      <main className="mx-auto max-w-3xl px-3 py-3 sm:px-4 sm:py-4">
        <Link href="/sports/badminton/events" className="mb-2 inline-block text-xs text-[var(--color-muted)] hover:text-[var(--color-ink)]">
          {copy.backEvents}
        </Link>
        <BadmintonScoreboard slug={slug} editToken={editToken} canEdit={!!editToken} />
      </main>
    </div>
  );
}
