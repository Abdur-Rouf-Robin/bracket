'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { cardBits, localizeBoardResult, useBoardCopy } from '@/lib/board-copy';

type Kind = 'GOAL' | 'OWN_GOAL' | 'YELLOW' | 'RED';
type Side = 'home' | 'away';

type Board = {
  slug: string;
  title: string;
  status: 'LIVE' | 'FINISHED' | string;
  homeTeamName: string;
  awayTeamName: string;
  homeGoals: number;
  awayGoals: number;
  homeYellow: number;
  awayYellow: number;
  homeRed: number;
  awayRed: number;
  result: string | null;
  actions: Array<{
    id: string;
    sequence: number;
    kind: Kind;
    side: Side;
    playerName: string | null;
  }>;
  roster?: Array<{ id: string; name: string }>;
};

export function FootballScoreboard({
  slug,
  editToken,
  canEdit,
}: {
  slug: string;
  editToken: string;
  canEdit: boolean;
}) {
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [playerName, setPlayerName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const board = useQuery({
    queryKey: ['football-match', slug],
    queryFn: () => api<Board>(`/football/matches/${slug}`),
    refetchInterval: 4000,
  });

  function authHeaders() {
    return { 'x-football-edit-token': editToken };
  }

  const act = useMutation({
    mutationFn: (body: { kind: Kind; side: Side }) =>
      api<Board>(`/football/matches/${slug}/action`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          ...body,
          playerName: playerName.trim() || undefined,
        }),
      }),
    onSuccess: (next) => {
      qc.setQueryData(['football-match', slug], next);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const undo = useMutation({
    mutationFn: () =>
      api<Board>(`/football/matches/${slug}/undo`, {
        method: 'POST',
        headers: authHeaders(),
      }),
    onSuccess: (next) => qc.setQueryData(['football-match', slug], next),
    onError: (err: Error) => toast.error(err.message),
  });

  const updateLine = useMutation({
    mutationFn: (input: { id: string; playerName?: string; kind?: Kind; side?: Side }) =>
      api<Board>(`/football/matches/${slug}/actions/${input.id}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          ...(input.playerName !== undefined ? { playerName: input.playerName } : {}),
          ...(input.kind ? { kind: input.kind } : {}),
          ...(input.side ? { side: input.side } : {}),
        }),
      }),
    onSuccess: (next, input) => {
      if (input.playerName !== undefined) setEditingId(null);
      qc.setQueryData(['football-match', slug], next);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeLine = useMutation({
    mutationFn: (id: string) =>
      api<Board>(`/football/matches/${slug}/actions/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      }),
    onSuccess: (next) => qc.setQueryData(['football-match', slug], next),
    onError: (err: Error) => toast.error(err.message),
  });

  const finish = useMutation({
    mutationFn: (reopen: boolean) =>
      api<Board>(`/football/matches/${slug}/${reopen ? 'reopen' : 'finish'}`, {
        method: 'POST',
        headers: authHeaders(),
      }),
    onSuccess: (next) => qc.setQueryData(['football-match', slug], next),
    onError: (err: Error) => toast.error(err.message),
  });

  const data = board.data;
  const live = data?.status === 'LIVE';
  const scoring = canEdit && live && !act.isPending;

  async function copyWatch() {
    const url = `${window.location.origin}/sports/football/watch/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success(copy.watchCopied);
    } catch {
      toast.error(copy.watchFailed);
    }
  }

  if (board.isLoading && !data) {
    return <p className="text-sm text-[var(--color-muted)]">{copy.loadingBoard}</p>;
  }
  if (board.error || !data) {
    return (
      <p className="text-sm text-[var(--color-danger)]">
        {board.error instanceof Error ? board.error.message : copy.boardMissing}
      </p>
    );
  }

  return (
    <div>
      <div className="sticky top-[calc(var(--header-h)+env(safe-area-inset-top,0px))] z-40 -mx-3 border-b border-[var(--color-line)] bg-[var(--color-paper)] px-3 py-3 sm:-mx-4 sm:px-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 text-right">
            <p className="truncate text-sm font-semibold">{data.homeTeamName}</p>
            <p className="truncate text-[10px] text-[var(--color-muted)]">{cardBits(copy, data.homeYellow, data.homeRed)}</p>
          </div>
          <p className="font-display shrink-0 text-3xl font-bold tabular-nums">
            {data.homeGoals}
            <span className="px-1 text-[var(--color-muted)]">–</span>
            {data.awayGoals}
          </p>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{data.awayTeamName}</p>
            <p className="truncate text-[10px] text-[var(--color-muted)]">{cardBits(copy, data.awayYellow, data.awayRed)}</p>
          </div>
        </div>
        <p className="mt-1 text-center text-xs text-[var(--color-muted)]">
          {localizeBoardResult(copy, data.result) || (live ? copy.live : data.title)}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => void copyWatch()}>
          {copy.copyWatch}
        </Button>
        <Button type="button" size="sm" variant="outline" asChild>
          <Link href={`/sports/football/card/${slug}`}>{copy.resultCard}</Link>
        </Button>
        {canEdit && live && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={undo.isPending || data.actions.length === 0}
            onClick={() => undo.mutate()}
          >
            {copy.undo}
          </Button>
        )}
        {canEdit && live && (
          <Button
            type="button"
            size="sm"
            disabled={finish.isPending}
            onClick={() => {
              if (window.confirm(copy.finishConfirm)) finish.mutate(false);
            }}
          >
            {copy.finish}
          </Button>
        )}
        {canEdit && !live && (
          <Button type="button" size="sm" variant="outline" disabled={finish.isPending} onClick={() => finish.mutate(true)}>
            {copy.reopen}
          </Button>
        )}
      </div>

      {canEdit && live && (
        <div className="mt-4 space-y-3">
          {(data.roster?.length ?? 0) > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">{copy.savedNames}</p>
              <div className="flex flex-wrap gap-2">
                {data.roster!.map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    aria-pressed={playerName === player.name}
                    onClick={() => setPlayerName(player.name)}
                    className={`min-h-10 rounded-full border px-3 py-2 text-sm ${
                      playerName === player.name
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                        : 'border-[var(--color-line)]'
                    }`}
                  >
                    {player.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          <Input
            value={playerName}
            onChange={(event) => setPlayerName(event.target.value)}
            placeholder={copy.playerOptional}
            aria-label={copy.playerName}
            maxLength={40}
            className="h-11"
          />
          <div className="grid grid-cols-2 gap-3">
            {([
              ['home', data.homeTeamName],
              ['away', data.awayTeamName],
            ] as const).map(([side, name]) => (
              <div key={side} className="space-y-2">
                <p className="truncate text-center text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  {name}
                </p>
                {([
                  ['GOAL', copy.goal],
                  ['OWN_GOAL', copy.ownGoal],
                  ['YELLOW', copy.yellow],
                  ['RED', copy.red],
                ] as const).map(([kind, label]) => (
                  <Button
                    key={kind}
                    type="button"
                    variant={kind === 'GOAL' ? 'primary' : 'outline'}
                    className="h-12 w-full"
                    disabled={!scoring}
                    onClick={() => act.mutate({ kind, side })}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <ul className="mt-4 space-y-1">
        {data.actions.length === 0 && (
          <li className="text-sm text-[var(--color-muted)]">{copy.noGoalsYet}</li>
        )}
        {data.actions.map((action) => (
          <li key={action.id} className="flex flex-wrap items-center justify-between gap-2 text-sm sm:flex-nowrap sm:gap-3">
            <span className="min-w-0 flex-1">
              {canEdit ? (
                <select
                  className="h-11 max-w-full rounded-md border border-[var(--color-line)] bg-transparent px-1 text-base sm:h-8 sm:max-w-[8.5rem] sm:text-xs"
                  value={action.kind}
                  aria-label={copy.kindWord}
                  disabled={updateLine.isPending}
                  onChange={(event) => updateLine.mutate({ id: action.id, kind: event.target.value as Kind })}
                >
                  <option value="GOAL">{copy.goal}</option>
                  <option value="OWN_GOAL">{copy.ownGoal}</option>
                  <option value="YELLOW">{copy.yellow}</option>
                  <option value="RED">{copy.red}</option>
                </select>
              ) : (
                <span>
                  {{ GOAL: copy.goal, OWN_GOAL: copy.ownGoal, YELLOW: copy.yellow, RED: copy.red }[action.kind] ?? action.kind}
                </span>
              )}
              {editingId === action.id ? (
                <Input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  className="ml-2 inline-flex h-11 w-32 sm:h-8"
                  maxLength={40}
                  aria-label={copy.playerName}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      updateLine.mutate({ id: action.id, playerName: draft.trim() });
                    }
                  }}
                />
              ) : (
                action.playerName ? ` · ${action.playerName}` : ''
              )}
            </span>
            <span className="flex items-center gap-1">
              {canEdit ? (
                <select
                  className="h-11 max-w-[9.5rem] rounded-md border border-[var(--color-line)] bg-transparent px-1 text-base sm:h-8 sm:max-w-[8rem] sm:text-xs"
                  value={action.side}
                  aria-label={copy.sideWord}
                  disabled={updateLine.isPending}
                  onChange={(event) => updateLine.mutate({ id: action.id, side: event.target.value as Side })}
                >
                  <option value="home">{data.homeTeamName}</option>
                  <option value="away">{data.awayTeamName}</option>
                </select>
              ) : (
                <span className="text-xs text-[var(--color-muted)]">
                  {action.side === 'home' ? data.homeTeamName : data.awayTeamName}
                </span>
              )}
              {canEdit && (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={copy.edit}
                    disabled={updateLine.isPending}
                    onClick={() => {
                      if (editingId === action.id) {
                        updateLine.mutate({ id: action.id, playerName: draft.trim() });
                        return;
                      }
                      setEditingId(action.id);
                      setDraft(action.playerName ?? '');
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={copy.removeLine}
                    disabled={removeLine.isPending}
                    onClick={() => {
                      if (window.confirm(copy.removeLine)) removeLine.mutate(action.id);
                    }}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
