'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { ArrowRight, Play, Sparkles } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { MiniBracket } from '@/components/marketing/mini-bracket';
import { QuickStart } from '@/components/marketing/quick-start';
import { SAMPLE_TEAMS, buildPreview } from '@/components/marketing/generate-preview';
import {
  CommunitiesEventsPromo,
  FeatureGrid,
  FinalCta,
  FormatGrid,
  HomeFaq,
  HowItWorks,
  LiveMatches,
  LiveRail,
  UpcomingTournaments,
  PricingTeaser,
  SportsLinks,
  Testimonials,
  TrustBand,
} from '@/components/marketing/home-sections';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';
import { useLocale } from '@/lib/locale';

function Hero() {
  const { user } = useAuth();
  const { locale, t } = useLocale();
  const demo = useMemo(
    () => buildPreview('SINGLE_ELIMINATION', SAMPLE_TEAMS, { thirdPlace: false, seed: 7 }),
    [],
  );

  return (
    <section className="relative overflow-hidden border-b border-[var(--color-line)]">
      <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-[32rem] w-[60rem] -translate-x-1/2 rounded-full opacity-40 blur-3xl"
        style={{
          background:
            'radial-gradient(closest-side, color-mix(in srgb, var(--color-accent) 40%, transparent), transparent 70%)',
        }}
        aria-hidden
      />
      <div className="container-page relative grid items-center gap-8 py-10 sm:gap-10 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
        <div>
          <span className="badge badge-accent">
            <Sparkles className="size-3" aria-hidden /> Brackets, courts, and a live table
          </span>
          <h1 className="font-display mt-5 text-[2rem] font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            {locale === 'en' ? (
              <>
                A live bracket
                <br />
                <span className="gradient-text">and a real venue schedule.</span>
              </>
            ) : (
              t('hero.title')
            )}
          </h1>
          <p className="mt-5 max-w-xl text-base text-[var(--color-muted)] sm:text-lg">
            {locale === 'en'
              ? 'Share one link. Score from your phone. Courts, rest rules and blackouts stay in sync with the bracket — including ball-by-ball cricket, which the usual bracket tools do not run.'
              : t('hero.body')}
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button size="lg" className="gaming-glow w-full sm:w-auto" asChild>
              <Link href={user?.role === 'ADMIN' ? '/tournaments/announce' : '/#upcoming'}>
                {user?.role === 'ADMIN' ? 'Announce a tournament' : 'See upcoming tournaments'} <ArrowRight />
              </Link>
            </Button>
            <Button size="lg" variant="secondary" className="w-full sm:w-auto" asChild>
              <Link href="/bracket-generator">
                <Play /> Try the bracket generator
              </Link>
            </Button>
          </div>
          <p className="mt-4 text-xs text-[var(--color-muted)]">
            {locale === 'en'
              ? 'Starter is free for one active tournament · Viewers never need an account'
              : t('hero.fine')}
          </p>

          <div className="mt-10 hidden lg:block">
            <p className="font-display mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--color-muted)]">
              Live preview · 8-team single elimination
            </p>
            <MiniBracket preview={demo} compact className="border border-[var(--color-line)] bg-[var(--color-card)]/60" />
          </div>
        </div>

        <div className="float-slow lg:justify-self-end lg:w-full lg:max-w-md">
          <QuickStart />
        </div>
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <MarketingShell>
      <Hero />
      <UpcomingTournaments />
      <TrustBand />
      <LiveMatches />
      <LiveRail />
      <HowItWorks />
      <FormatGrid />
      <FeatureGrid />
      <CommunitiesEventsPromo />
      <SportsLinks />
      <Testimonials />
      <PricingTeaser />
      <HomeFaq />
      <FinalCta />
    </MarketingShell>
  );
}
