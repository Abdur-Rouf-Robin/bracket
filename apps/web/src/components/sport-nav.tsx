'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LanguageSwitch } from '@/components/language-switch';
import { useLocale } from '@/lib/locale';

const SECTIONS = [
  {
    href: '/events',
    key: 'nav.event' as const,
    match: (p: string) => p.startsWith('/events') || p.startsWith('/e/'),
  },
  {
    href: '/browse',
    key: 'nav.tournament' as const,
    match: (p: string) =>
      p.startsWith('/browse') ||
      p.startsWith('/search') ||
      p.startsWith('/t/') ||
      p.startsWith('/tournaments'),
  },
  {
    href: '/communities',
    key: 'nav.community' as const,
    match: (p: string) => p.startsWith('/communities') || p.startsWith('/c/'),
  },
];

export function SportNav() {
  const pathname = usePathname() ?? '/';
  const { t } = useLocale();
  const showLanguage =
    pathname.startsWith('/sports/') || pathname.includes('/scoreboard/');

  return (
    <nav aria-label="Sections" className="border-b border-[var(--color-line)] bg-[var(--color-surface)]/80">
      <div className="scrollbar-none mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-3 py-2 sm:px-6">
        {SECTIONS.map((section) => {
          const active = section.match(pathname);
          return (
            <Link
              key={section.href}
              href={section.href}
              className={`inline-flex min-h-11 shrink-0 items-center rounded-md px-3 py-1.5 text-sm font-semibold transition sm:min-h-9 sm:px-4 ${
                active
                  ? 'bg-[var(--color-accent)] text-[#041018]'
                  : 'text-[var(--color-muted)] hover:bg-[var(--color-card)] hover:text-[var(--color-ink)]'
              }`}
            >
              {t(section.key)}
            </Link>
          );
        })}
        {showLanguage && <LanguageSwitch />}
      </div>
    </nav>
  );
}
