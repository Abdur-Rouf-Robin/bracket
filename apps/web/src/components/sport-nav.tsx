'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LanguageSwitch } from '@/components/language-switch';
import { useCricketCopy } from '@/lib/cricket-copy';

const SPORTS = [
  { href: '/', key: 'brackets' as const, match: (p: string) => p === '/' || p.startsWith('/t/') || p.startsWith('/tournaments') || p.startsWith('/dashboard') || p.startsWith('/browse') },
  { href: '/sports/football', key: 'football' as const, match: (p: string) => p.startsWith('/sports/football') },
  { href: '/sports/badminton', key: 'badminton' as const, match: (p: string) => p.startsWith('/sports/badminton') },
  { href: '/sports/cricket', key: 'cricket' as const, match: (p: string) => p.startsWith('/sports/cricket') || p.includes('/scoreboard/') },
] as const;

export function SportNav() {
  const pathname = usePathname() ?? '/';
  const copy = useCricketCopy();
  const showLanguage =
    pathname.startsWith('/sports/cricket') ||
    pathname.startsWith('/sports/football') ||
    pathname.startsWith('/sports/badminton') ||
    pathname.includes('/scoreboard/');

  return (
    <nav
      aria-label="Sport modes"
      className="border-b border-[var(--color-line)] bg-[var(--color-surface)]/80"
    >
      <div className="mx-auto flex max-w-6xl items-center gap-1 px-4 py-2 sm:px-6">
        {SPORTS.map((s) => {
          const active = s.match(pathname);
          return (
            <Link
              key={s.href}
              href={s.href}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold transition sm:px-4 ${
                active
                  ? 'bg-[var(--color-accent)] text-[#041018]'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-card)] hover:text-[var(--color-ink)]'
              }`}
            >
              {copy[s.key]}
            </Link>
          );
        })}
        {showLanguage && <LanguageSwitch />}
      </div>
    </nav>
  );
}
