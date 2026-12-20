'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Gamepad2, LayoutGrid } from 'lucide-react';
import { api } from '@/lib/api';

export type CatalogGame = { id: string; name: string; category: string; slug: string | null };

export function sportKeyOf(name: string | null | undefined): 'cricket' | 'football' | 'badminton' | null {
  const n = (name ?? '').toLowerCase();
  if (n.includes('cricket')) return 'cricket';
  if (n.includes('football') || n.includes('soccer')) return 'football';
  if (n.includes('badminton')) return 'badminton';
  return null;
}

export function GamePicker({
  title,
  description,
  basePath,
}: {
  title: string;
  description: string;
  basePath: string;
}) {
  const { data = [], isLoading } = useQuery({
    queryKey: ['games'],
    queryFn: () => api<CatalogGame[]>('/games'),
  });
  const groups = new Map<string, CatalogGame[]>();
  for (const game of data) {
    const list = groups.get(game.category) ?? [];
    list.push(game);
    groups.set(game.category, list);
  }

  return (
    <section>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]">{title}</p>
      <h1 className="font-display mt-1 text-3xl font-bold">Choose a game</h1>
      <p className="mt-2 max-w-xl text-sm text-[var(--color-muted)]">{description}</p>
      <Link
        href={`${basePath}?game=all`}
        className="gaming-card mt-6 flex items-center gap-3 rounded-2xl px-4 py-4 transition hover:border-[var(--color-accent)]/40"
      >
        <span className="inline-flex size-10 items-center justify-center rounded-xl bg-[var(--color-accent)]/15 text-[var(--color-accent)]">
          <LayoutGrid className="size-5" />
        </span>
        <span>
          <span className="block font-semibold">All games</span>
          <span className="block text-xs text-[var(--color-muted)]">Show everything, not one sport</span>
        </span>
      </Link>
      {isLoading && <p className="mt-6 text-sm text-[var(--color-muted)]">Loading games…</p>}
      <div className="mt-8 space-y-8">
        {[...groups.entries()].map(([category, games]) => (
          <div key={category}>
            <h2 className="font-display text-lg font-bold">{category}</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {games.map((game) => (
                <li key={game.id}>
                  <Link
                    href={`${basePath}?game=${encodeURIComponent(game.id)}`}
                    className="gaming-card flex h-full items-center gap-3 rounded-2xl px-4 py-4 transition hover:border-[var(--color-accent)]/40"
                  >
                    <Gamepad2 className="size-5 shrink-0 text-[var(--color-accent)]" />
                    <span className="font-semibold">{game.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ChangeGame({ href }: { href: string }) {
  return (
    <Link href={href} className="text-sm font-semibold text-[var(--color-accent)] hover:underline">
      Change game
    </Link>
  );
}
