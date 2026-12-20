'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { LanguageSwitch } from '@/components/language-switch';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { api } from '@/lib/api';
import { useBoardCopy } from '@/lib/board-copy';
import { useCricketCopy } from '@/lib/cricket-copy';
import { useAuth } from '@/lib/auth';
import { type LedgerEvent, type LedgerSport } from '@/lib/ledger';
import { cn } from '@/lib/utils';

export function LedgerShell({
  sport,
  eventId,
  children,
}: {
  sport: LedgerSport;
  eventId?: string;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? '';
  const { token } = useAuth();
  const copy = useBoardCopy();
  const sportName = useCricketCopy();
  const { data: event } = useQuery({
    queryKey: ['ledger', sport, 'event', eventId],
    queryFn: () => api<LedgerEvent>(`/costing/${sport}/events/${eventId}`, { token }),
    enabled: !!token && !!eventId,
  });
  const base = `/costing/${sport}`;
  const links = eventId
    ? [
        { href: `${base}/${eventId}`, label: copy.dashboard, exact: true },
        { href: `${base}/${eventId}/money`, label: copy.addMoney },
        { href: `${base}/${eventId}/costs`, label: copy.addCost },
        { href: `${base}/${eventId}/settle`, label: copy.settlement },
      ]
    : [{ href: base, label: copy.events, exact: true }];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="border-b border-[var(--color-line)] bg-[var(--color-paper)]">
        <nav aria-label="Costing" className="scrollbar-none container-page flex items-center gap-2 overflow-x-auto py-3">
          <Link href={base} className="shrink-0 text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-accent)]">
            {event?.name ?? sportName[sport]}
          </Link>
          <span className="h-4 w-px shrink-0 bg-[var(--color-line)]" aria-hidden />
          {links.map((link) => {
            const active = link.exact ? pathname === link.href : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition',
                  active
                    ? 'bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                    : 'text-[var(--color-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-ink)]',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {link.label}
              </Link>
            );
          })}
          <LanguageSwitch />
        </nav>
      </div>
      <main className="container-page flex min-h-0 flex-1 flex-col py-4">{children}</main>
      <SiteFooter />
    </div>
  );
}
