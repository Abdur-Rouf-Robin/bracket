'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  Bike,
  CalendarClock,
  Check,
  ClipboardList,
  Code2,
  Download,
  Dumbbell,
  FileText,
  Gamepad2,
  Goal,
  LayoutGrid,
  ListOrdered,
  MonitorPlay,
  Palette,
  QrCode,
  Radio,
  Star,
  Swords,
  Trophy,
  Users,
  Vote,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import type { SearchResultItem } from '@bracket/shared';
import { LiveListingButton, type LiveKind } from '@/components/live-listing-button';
import { Button } from '@/components/ui/button';
import { PLANS } from '@/lib/plans';
import { api } from '@/lib/api';
import { useLocale } from '@/lib/locale';
import { FORMAT_LINKS } from '@/components/site-header';
import { TournamentCard } from '@/components/sharing/discovery-card';
import { SectionHeading } from './marketing-shell';
import { Faq } from './faq';

export const FORMAT_CARDS: { href: string; title: string; blurb: string; icon: typeof Trophy; math: string }[] = [
  { href: '/formats/single-elimination', title: 'Single elimination', blurb: 'Lose once and you are out. The classic knockout tree.', icon: Trophy, math: 'n − 1 matches' },
  { href: '/formats/double-elimination', title: 'Double elimination', blurb: 'Winners and losers brackets. Everyone gets a second chance.', icon: Swords, math: '2n − 2 matches' },
  { href: '/formats/round-robin', title: 'Round robin', blurb: 'Everyone plays everyone. Ranked by points and tiebreakers.', icon: ListOrdered, math: 'n(n − 1) / 2 matches' },
  { href: '/formats/swiss', title: 'Swiss system', blurb: 'Pair similar records each round. Big fields, few rounds.', icon: LayoutGrid, math: 'log₂(n) rounds' },
  { href: '/formats/groups-knockout', title: 'Groups + knockout', blurb: 'World-Cup style: group stage, then a bracket for advancers.', icon: Goal, math: 'groups + KO tree' },
  { href: '/formats/free-for-all', title: 'Free for all', blurb: 'Placement-based events — battle royale, party games, heats.', icon: Gamepad2, math: 'placement points' },
  { href: '/formats/leaderboard', title: 'Leaderboard', blurb: 'Multiple scoring events feeding a cumulative table.', icon: BarChart3, math: 'events × points' },
  { href: '/formats/racing', title: 'Racing', blurb: 'Time trials, single races and multi-race Grand Prix series.', icon: Bike, math: 'time or F1 points' },
  { href: '/formats/gauntlet', title: 'Gauntlet', blurb: 'Winner stays. The next seed walks on.', icon: Swords, math: 'n − 1 matches' },
  { href: '/formats/custom-bracket', title: 'Custom bracket', blurb: 'Your list order is the bracket. 1 plays 2, 3 plays 4.', icon: LayoutGrid, math: 'your pairings' },
];

const FEATURES = [
  { icon: Radio, title: 'Live standings', body: 'Scores, brackets and tables update for every viewer in real time — no refresh needed.' },
  { icon: CalendarClock, title: 'Auto-scheduler', body: 'Generate match times across venues and referees, respecting availability and rest gaps.' },
  { icon: MonitorPlay, title: 'Stations & station queue', body: 'Assign matches to tables, courts or PCs and show the up-next queue on any screen.' },
  { icon: ClipboardList, title: 'Check-in & sign-up pages', body: 'Public registration with custom fields, waivers, waitlists and day-of check-in.' },
  { icon: Users, title: 'Communities & Elo rankings', body: 'Run a club or league with roles, followers, announcements and cross-tournament ratings.' },
  { icon: Trophy, title: 'Events & tickets', body: 'Bundle tournaments into an event, sell tickets and check attendees in with QR codes.' },
  { icon: QrCode, title: 'Embeds, QR & TV mode', body: 'Embed brackets anywhere, print QR posters, and run an auto-rotating TV display.' },
  { icon: Vote, title: 'Predictions & voting', body: 'Let fans predict brackets and vote on matches with leaderboards for the sharpest picks.' },
  { icon: Star, title: 'Player stats & MVP', body: 'Track goals, kills, assists or runs per player and crown MVPs automatically.' },
  { icon: Download, title: 'CSV / PDF export', body: 'Export participants, schedules, results and standings for spreadsheets or print.' },
  { icon: Code2, title: 'API & webhooks', body: 'Build on a REST API with keys and webhooks for results, registrations and more.' },
  { icon: Palette, title: 'Custom branding', body: 'Your colours, logo and sponsors on public pages and embeds.' },
];

const SPORTS: { label: string; href: string; icon: typeof Trophy }[] = [
  { label: 'Football', href: '/sports/football', icon: Goal },
  { label: 'Cricket', href: '/sports/cricket', icon: Dumbbell },
  { label: 'Padel & tennis', href: '/search?q=padel', icon: Swords },
  { label: 'Esports', href: '/search?q=esports', icon: Gamepad2 },
  { label: 'Basketball', href: '/search?q=basketball', icon: Trophy },
  { label: 'Table tennis', href: '/search?q=table%20tennis', icon: LayoutGrid },
  { label: 'Chess', href: '/search?q=chess', icon: ListOrdered },
  { label: 'Racing', href: '/formats/racing', icon: Bike },
];

const TESTIMONIALS = [
  {
    quote: 'We moved our 96-team futsal league off spreadsheets in a weekend. Parents follow live standings on their phones and stopped messaging me for results.',
    name: 'Maya R.',
    role: 'League coordinator, community futsal',
  },
  {
    quote: 'The station queue saved the day. Sixteen setups, 200 players, and nobody asked "where do I play next?" all day.',
    name: 'Devon K.',
    role: 'Tournament organizer, fighting games',
  },
  {
    quote: 'Groups into knockout with best-thirds, ET and penalties handled correctly. It is the first tool that gets football rules right.',
    name: 'Tomás A.',
    role: 'Club secretary, amateur football',
  },
];

const HOME_FAQ = [
  { q: 'How are byes handled?', a: 'When the number of participants is not a power of two, top seeds receive byes in the first round automatically. Byes are shown in the bracket and advance the seeded participant without a match.' },
  { q: 'Can I add a third-place match?', a: 'Yes. Enable "third place / placement matches" in tournament settings for single or double elimination, and the bracket adds a consolation final between the semi-final losers. You can also run placement ladders for 5th–8th and beyond.' },
  { q: 'Do viewers need an account?', a: 'No. Public tournament pages, brackets, schedules and standings are viewable by anyone with the link — no login required. Only organizers and participants who register need accounts.' },
  { q: 'Can I embed a bracket on my website?', a: 'Every public tournament has an embed URL you can drop into an iframe. Pick light, dark or a custom theme to match your site.' },
  { q: 'Does it work on mobile?', a: 'Yes. Everything — including score entry, check-in and the station queue — is designed mobile-first so you can run the whole event from your phone.' },
  { q: 'Can participants be teams with rosters?', a: 'Yes. Participants can be individuals or teams with players, captains and substitutes. Player-level stats and MVP awards are available for team sports.' },
  { q: 'Can I keep a tournament private?', a: 'You can hide a tournament from browse and search engines, restrict it to a password, or keep it fully private to organizers until you are ready to publish.' },
  { q: 'What does it cost?', a: 'Starter is free for one active tournament — a tournament that had a result in the last 30 days. Premier is $9/month for unlimited active tournaments, co-admins and score editors. Viewers never pay.' },
];

export function TrustBand() {
  const items = [
    { value: '10', label: 'formats supported' },
    { value: '0', label: 'logins needed for viewers' },
    { value: 'Live', label: 'updates on every device' },
    { value: '1', label: 'free active tournament' },
  ];
  return (
    <section aria-label="Highlights" className="border-y border-[var(--color-line)] bg-[var(--color-surface)]/40">
      <div className="container-page grid grid-cols-2 divide-[var(--color-line)] py-6 md:grid-cols-4 md:divide-x">
        {items.map((i) => (
          <div key={i.label} className="px-4 py-2 text-center">
            <p className="font-display text-2xl font-bold text-[var(--color-accent)] md:text-3xl">{i.value}</p>
            <p className="text-xs uppercase tracking-wide text-[var(--color-muted)]">{i.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { n: '1', title: 'Add participants & pick a format', body: 'Paste names, import a CSV, or open public sign-ups. Choose any format — we suggest one based on your field size.' },
    { n: '2', title: 'Generate the bracket or schedule', body: 'Seed, shuffle, draw groups live, and auto-schedule across venues, stations and referees in one click.' },
    { n: '3', title: 'Enter scores live from your phone', body: 'Results flow to brackets, standings, stats and embeds instantly. Share cards, QR posters and TV mode included.' },
  ];
  return (
    <section className="container-page py-12 md:py-20">
      <SectionHeading eyebrow="How it works" title="From names to final in three steps" />
      <ol className="mt-12 grid gap-6 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.n} className="card card-hover relative p-6">
            <span className="font-display inline-flex size-10 items-center justify-center rounded-xl bg-[var(--color-accent)] text-lg font-bold text-[var(--color-accent-fg)]">
              {s.n}
            </span>
            <h3 className="font-display mt-4 text-lg font-bold">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-muted)]">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function FormatGrid() {
  return (
    <section className="border-t border-[var(--color-line)] bg-[var(--color-surface)]/30 py-12 md:py-20">
      <div className="container-page">
        <SectionHeading eyebrow="Formats" title="Every format, done right" description="Brackets are generated by a tested engine with correct seeding, byes, tiebreakers and placement rules." />
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FORMAT_CARDS.map((f) => (
            <Link key={f.href} href={f.href} className="card card-hover group flex flex-col p-5">
              <f.icon className="size-6 text-[var(--color-accent)]" aria-hidden />
              <h3 className="font-display mt-4 text-base font-bold group-hover:text-[var(--color-accent)]">{f.title}</h3>
              <p className="mt-1.5 flex-1 text-sm text-[var(--color-muted)]">{f.blurb}</p>
              <p className="mt-4 font-mono text-[11px] text-[var(--color-muted)]">{f.math}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FeatureGrid() {
  return (
    <section className="container-page py-12 md:py-20">
      <SectionHeading eyebrow="Everything included" title="Feature-rich without the clutter" description="The power of a pro tournament suite, wrapped in an interface that a first-time organizer can run in minutes." />
      <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="card p-5">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-accent)]/12 text-[var(--color-accent)]">
                <f.icon className="size-4" aria-hidden />
              </span>
              <h3 className="font-display text-sm font-bold">{f.title}</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[var(--color-muted)]">{f.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 text-center">
        <Button variant="outline" asChild>
          <Link href="/features">Compare all features <ArrowRight /></Link>
        </Button>
      </div>
    </section>
  );
}

export function CommunitiesEventsPromo() {
  return (
    <section className="border-y border-[var(--color-line)] bg-[var(--color-surface)]/30 py-12 md:py-20">
      <div className="container-page grid gap-6 lg:grid-cols-2">
        <div className="gaming-card relative overflow-hidden rounded-2xl p-8">
          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-[var(--color-accent)]/15 blur-3xl" aria-hidden />
          <Users className="size-7 text-[var(--color-accent)]" aria-hidden />
          <h3 className="font-display mt-4 text-2xl font-bold">Communities</h3>
          <p className="mt-2 max-w-md text-[var(--color-muted)]">
            One home for your club or league: members with roles, followers, announcements, templates, and Elo rankings that carry across every tournament you run.
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            {['Owner, admin, collaborator & affiliate roles', 'Elo rankings with configurable K-factors', 'Reusable tournament templates'].map((t) => (
              <li key={t} className="flex items-center gap-2"><Check className="size-4 text-[var(--color-ok)]" aria-hidden />{t}</li>
            ))}
          </ul>
          <Button className="mt-6" variant="secondary" asChild>
            <Link href="/communities">Explore communities <ArrowRight /></Link>
          </Button>
        </div>
        <div className="gaming-card relative overflow-hidden rounded-2xl p-8">
          <div className="absolute -right-10 -top-10 size-40 rounded-full bg-[var(--color-accent-glow)]/20 blur-3xl" aria-hidden />
          <CalendarClock className="size-7 text-[var(--color-accent-glow)]" aria-hidden />
          <h3 className="font-display mt-4 text-2xl font-bold">Events</h3>
          <p className="mt-2 max-w-md text-[var(--color-muted)]">
            Group several tournaments under one event page with venue details, streams, a shared schedule and ticket sales with QR check-in.
          </p>
          <ul className="mt-5 space-y-2 text-sm">
            {['Multiple tournaments, one landing page', 'Tickets, orders and door check-in', 'Stream links and venue maps'].map((t) => (
              <li key={t} className="flex items-center gap-2"><Check className="size-4 text-[var(--color-ok)]" aria-hidden />{t}</li>
            ))}
          </ul>
          <Button className="mt-6" variant="secondary" asChild>
            <Link href="/events">Browse events <ArrowRight /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function SportsLinks() {
  return (
    <section className="container-page py-10 sm:py-16">
      <SectionHeading eyebrow="Built for your sport" title="Presets for the games you play" description="Sport-aware scoring: goals and cards, overs and wickets, sets and games, kills and placements." />
      <div className="mt-10 flex flex-wrap justify-center gap-2">
        {SPORTS.map((s) => (
          <Link
            key={s.label}
            href={s.href}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-card)] px-4 py-2 text-sm font-semibold transition hover:border-[var(--color-accent)]/50 hover:text-[var(--color-accent)]"
          >
            <s.icon className="size-4" aria-hidden />
            {s.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section className="border-t border-[var(--color-line)] bg-[var(--color-surface)]/30 py-12 md:py-20">
      <div className="container-page">
        <SectionHeading eyebrow="Organizers" title="Run by people who run events" />
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <figure key={t.name} className="card flex flex-col p-6">
              <div className="flex gap-0.5 text-[var(--color-warning)]" aria-label="5 out of 5 stars">
                {Array.from({ length: 5 }).map((_, i) => <Star key={i} className="size-4 fill-current" aria-hidden />)}
              </div>
              <blockquote className="mt-4 flex-1 text-sm leading-relaxed">“{t.quote}”</blockquote>
              <figcaption className="mt-5 text-xs text-[var(--color-muted)]">
                <span className="font-semibold text-[var(--color-ink)]">{t.name}</span> · {t.role}
              </figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-[var(--color-muted)]">Example quotes for illustration.</p>
      </div>
    </section>
  );
}

type LiveCard = {
  kind: string;
  id: string;
  name: string;
  href: string;
  label: string;
};

export function LiveMatches() {
  const { locale } = useLocale();
  const { data } = useQuery({
    queryKey: ['live-listings'],
    queryFn: () => api<LiveCard[]>('/live/listings'),
    staleTime: 15_000,
    retry: 0,
  });
  if (!data?.length) return null;
  const title = locale === 'bn' ? 'লাইভ ম্যাচ' : 'Live matches';
  return (
    <section className="container-page py-10">
      <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-red-500">Live</p>
      <h2 className="font-display mt-2 text-3xl font-bold tracking-tight">{title}</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.map((item) => (
          <article
            key={`${item.kind}-${item.id}`}
            className="rounded-2xl border border-[var(--color-line)] bg-[var(--color-card)] p-4 transition hover:border-red-500/40"
          >
            <Link href={item.href} className="block">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-red-600">
                <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
                {item.label}
              </span>
              <p className="mt-2 font-display text-lg font-bold leading-tight">{item.name}</p>
            </Link>
            <div className="mt-3">
              <LiveListingButton kind={item.kind as LiveKind} targetId={item.id} />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export function UpcomingTournaments() {
  const { data, isLoading } = useQuery({
    queryKey: ['discover-landing'],
    queryFn: () =>
      api<{ live: SearchResultItem[]; upcoming: SearchResultItem[] }>('/discover/landing'),
    staleTime: 30_000,
    retry: 0,
  });
  const items = data?.upcoming ?? [];
  return (
    <section id="upcoming" className="border-b border-[var(--color-line)] bg-[var(--color-surface)]/30 py-10 sm:py-16">
      <div className="container-page">
        <div className="mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-accent)]">
              Open for entry
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight">
              Upcoming tournaments
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[var(--color-muted)]">
              See the announced events, register your team, and follow the bracket online.
            </p>
          </div>
          <Button variant="outline" asChild>
            <Link href="/browse">All tournaments <ArrowRight /></Link>
          </Button>
        </div>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="gaming-card h-56 animate-pulse rounded-2xl opacity-50" />
            ))}
          </div>
        ) : items.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((t) => (
              <TournamentCard key={t.id} t={t} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--color-line)] bg-[var(--color-card)] px-4 py-10 text-center">
            <p className="font-display text-lg font-semibold">No upcoming tournament announced yet</p>
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Check back soon. When an admin publishes an event, it will appear here for everyone to join.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

export function LiveRail() {
  const { data } = useQuery({
    queryKey: ['discover-landing'],
    queryFn: () =>
      api<{ live: SearchResultItem[]; upcoming: SearchResultItem[] }>('/discover/landing'),
    staleTime: 30_000,
    retry: 0,
  });
  const items = (data?.live?.length ? data.live : data?.upcoming ?? []).slice(0, 4);
  if (!items.length) return null;
  const live = !!data?.live?.length;
  return (
    <section className="container-page py-10 sm:py-16">
      <div className="mb-6 flex flex-col items-start gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[var(--color-accent)]">
            {live ? 'Happening now' : 'Coming up'}
          </p>
          <h2 className="font-display mt-2 text-3xl font-bold tracking-tight">
            {live ? 'Open a live tournament' : 'Tournaments you can follow'}
          </h2>
        </div>
        <Button variant="outline" asChild>
          <Link href="/browse">Find tournaments <ArrowRight /></Link>
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((t) => (
          <TournamentCard key={t.id} t={t} />
        ))}
      </div>
    </section>
  );
}

export function PricingTeaser() {
  return (
    <section className="container-page py-12 md:py-20">
      <SectionHeading eyebrow="Pricing" title="Start free. Upgrade when you run more than one." />
      <div className="mx-auto mt-12 max-w-xl">
        <div className="card p-6">
          <p className="font-display text-sm font-bold uppercase tracking-widest text-[var(--color-muted)]">{PLANS.FREE.name}</p>
          <p className="font-display mt-2 text-4xl font-bold">$0</p>
          <p className="mt-1 text-sm text-[var(--color-muted)]">{PLANS.FREE.tagline}</p>
          <ul className="mt-5 space-y-2 text-sm">
            {PLANS.FREE.features.slice(0, 6).map((f) => (
              <li key={f} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-[var(--color-ok)]" aria-hidden />{f}</li>
            ))}
          </ul>
          <Button variant="primary" className="mt-6 w-full" asChild>
            <Link href="/register">Get started free</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export function HomeFaq() {
  return (
    <section className="border-t border-[var(--color-line)] bg-[var(--color-surface)]/30 py-12 md:py-20">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <SectionHeading align="left" eyebrow="FAQ" title="Questions, answered" description="Still curious? The help center covers every feature in depth." />
          <Button variant="outline" className="mt-6" asChild>
            <Link href="/help"><FileText /> Open help center</Link>
          </Button>
        </div>
        <Faq items={HOME_FAQ} />
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="container-page py-12 md:py-20">
      <div className="gaming-card gaming-glow relative overflow-hidden rounded-3xl px-4 py-10 text-center sm:px-6 sm:py-14 md:px-12">
        <div className="hero-grid absolute inset-0" aria-hidden />
        <div className="relative">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Ready to join the next event?</h2>
          <p className="mx-auto mt-3 max-w-lg text-[var(--color-muted)]">
            See the announced events, register your team, and follow every match online.
          </p>
          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <Button size="lg" className="w-full sm:w-auto" asChild>
              <Link href="/#upcoming">See upcoming tournaments</Link>
            </Button>
            <Button size="lg" variant="secondary" className="w-full sm:w-auto" asChild>
              <Link href="/bracket-generator">Try the bracket generator</Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-[var(--color-muted)]">
            Formats: {FORMAT_LINKS.map((f) => f.label).join(' · ')}
          </p>
        </div>
      </div>
    </section>
  );
}
