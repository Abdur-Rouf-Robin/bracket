import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { FeatureTable } from '@/components/marketing/feature-table';
import { MarketingShell, SectionHeading } from '@/components/marketing/marketing-shell';
import { Button } from '@/components/ui/button';
import { FEATURE_SECTIONS } from '@/lib/plans';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Every format, the scheduler and the cricket scoreboard are on Starter. Premier lifts the active-tournament cap and adds editors.',
};

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="container-page pt-10 pb-8 sm:pt-16 sm:pb-10">
        <SectionHeading
          eyebrow="Features"
          title="Everything you need to run a tournament"
          description="Score7-simple to run, Challonge-deep in options. Nothing is locked behind a subscription."
        />
        <nav aria-label="Feature sections" className="mt-8 flex flex-wrap justify-center gap-2">
          {FEATURE_SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-line)] bg-[var(--color-card)] px-3 py-2 text-xs font-semibold text-[var(--color-muted)] transition hover:border-[var(--color-accent)]/50 hover:text-[var(--color-ink)] sm:min-h-0 sm:py-1"
            >
              {s.title}
            </a>
          ))}
        </nav>
      </section>

      <section className="container-page pb-20">
        <FeatureTable />
        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-sm text-[var(--color-muted)]">
            Need something not listed? Check the{' '}
            <Link href="/help" className="text-[var(--color-accent)] underline-offset-4 hover:underline">
              help center
            </Link>{' '}
            or{' '}
            <Link href="/contact" className="text-[var(--color-accent)] underline-offset-4 hover:underline">
              contact us
            </Link>
            .
          </p>
          <Button size="lg" asChild>
            <Link href="/register">Start free <ArrowRight /></Link>
          </Button>
        </div>
      </section>
    </MarketingShell>
  );
}
