'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import type { Tournament } from '@/lib/types';
import type { TournamentSettings } from '@bracket/shared';

export function PlayersPerTeamSetting({
  tournament,
  token,
}: {
  tournament: Tournament;
  token: string;
}) {
  const qc = useQueryClient();
  const settings = (tournament.settings ?? {}) as TournamentSettings;
  const value = settings.playersPerTeam ?? 1;

  const mutation = useMutation({
    mutationFn: (playersPerTeam: number) =>
      api(`/tournaments/${tournament.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ settings: { playersPerTeam } }),
      }),
    onSuccess: () => {
      toast.success('Players per team saved');
      qc.invalidateQueries({ queryKey: ['tournament', tournament.slug] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="rounded-xl border border-[var(--color-line)] p-4">
      <label htmlFor={`players-per-team-${tournament.id}`} className="text-sm font-semibold">
        Players who can play per team
      </label>
      <input
        id={`players-per-team-${tournament.id}`}
        type="number"
        min={1}
        max={20}
        className="mt-2 w-28 rounded-md border border-[var(--color-line)] px-2 py-1.5 text-sm"
        defaultValue={value}
        key={value}
        disabled={mutation.isPending}
        onBlur={(e) => {
          const next = Math.min(20, Math.max(1, Math.round(Number(e.target.value) || 1)));
          e.target.value = String(next);
          if (next !== value) mutation.mutate(next);
        }}
      />
      <p className="mt-2 text-xs text-[var(--color-muted)]">
        Each match result can include this many players on a team. A roster can list more players.
        This tournament currently allows {value}.
      </p>
    </div>
  );
}
