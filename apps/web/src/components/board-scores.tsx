'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { localizeBoardResult, useBoardCopy } from '@/lib/board-copy';
import { localizeCricketResult, useCricketCopy } from '@/lib/cricket-copy';

type Line = { id: string; text: string };

export function BoardScores({
  sport,
  boardEventId,
}: {
  sport: 'cricket' | 'football' | 'badminton';
  boardEventId: string | null | undefined;
}) {
  const { token } = useAuth();
  const copy = useBoardCopy();
  const cricket = useCricketCopy();
  const scores = useQuery({
    queryKey: ['board-scores', sport, boardEventId],
    queryFn: async (): Promise<Line[]> => {
      if (sport === 'cricket') {
        const event = await api<{
          matches: Array<{ slug: string; homeTeamName: string | null; awayTeamName: string | null; homeScore: string | null; awayScore: string | null; result: string | null }>;
        }>(`/cricket/events/${boardEventId}`, { token });
        return event.matches.slice(0, 8).map((match) => ({
          id: match.slug,
          text: [
            `${match.homeTeamName ?? ''} ${match.homeScore ?? '—'}`.trim(),
            `${match.awayTeamName ?? ''} ${match.awayScore ?? '—'}`.trim(),
            localizeCricketResult(cricket, match.result),
          ]
            .filter(Boolean)
            .join(' · '),
        }));
      }
      const path = sport === 'football' ? `/football/events/${boardEventId}` : `/badminton/events/${boardEventId}`;
      const event = await api<{
        matches: Array<{
          slug: string;
          homeTeamName: string;
          awayTeamName: string;
          homeGoals?: number;
          awayGoals?: number;
          homeGames?: number;
          awayGames?: number;
          result: string | null;
        }>;
      }>(path, { token });
      return event.matches.slice(0, 8).map((match) => {
        const score =
          sport === 'football'
            ? `${match.homeGoals ?? 0}–${match.awayGoals ?? 0}`
            : `${match.homeGames ?? 0}–${match.awayGames ?? 0}`;
        return {
          id: match.slug,
          text: `${match.homeTeamName} ${score} ${match.awayTeamName}${
            match.result ? ` · ${localizeBoardResult(copy, match.result)}` : ''
          }`,
        };
      });
    },
    enabled: !!token && !!boardEventId,
  });

  if (!boardEventId) return null;
  const href =
    sport === 'cricket'
      ? `/sports/cricket/events/${boardEventId}`
      : sport === 'football'
        ? `/sports/football/events/${boardEventId}`
        : `/sports/badminton/events/${boardEventId}`;
  return (
    <section className="mt-4 rounded-xl border border-[var(--color-line)] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-sm font-semibold">{copy.resultWord}</h2>
        <Button type="button" size="sm" variant="outline" asChild>
          <Link href={href}>{copy.scoreboard}</Link>
        </Button>
      </div>
      {!!scores.data?.length && (
        <ul className="mt-2 space-y-1 text-sm text-[var(--color-muted)]">
          {scores.data.map((line) => (
            <li key={line.id}>{line.text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
