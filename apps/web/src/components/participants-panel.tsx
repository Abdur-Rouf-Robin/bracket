'use client';

import type { Team, Tournament } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ORGANIZER_ROSTER_MAX, type CheckInStatus } from '@bracket/shared';

type PlayerDraft = { key: string; id?: string; name: string };

function playerDrafts(team: Team): PlayerDraft[] {
  return (team.players ?? []).map((player) => ({
    key: player.id,
    id: player.id,
    name: player.name,
  }));
}

function formatWhen(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export function ParticipantsPanel({
  tournament,
  token,
  canManage,
  slug,
  userId,
  onCheckInSelf,
}: {
  tournament: Tournament;
  token?: string;
  canManage?: boolean;
  slug?: string;
  userId?: string;
  onCheckInSelf?: () => void;
}) {
  const qc = useQueryClient();
  const teams = [...tournament.teams].sort(
    (a, b) => (a.seed ?? 999) - (b.seed ?? 999),
  );
  const settings = tournament.settings as
    | {
        hideSeedNumbers?: boolean;
        playersPerTeam?: number;
        useFairPlayTiebreaker?: boolean;
        requireCheckIn?: boolean;
        lockRosterAfterGenerate?: boolean;
        playerNamesEditable?: boolean;
      }
    | undefined;
  const hideSeeds = settings?.hideSeedNumbers === true;
  const showFairPlay = settings?.useFairPlayTiebreaker === true;
  const requireCheckIn = settings?.requireCheckIn === true;
  const rosterLocked =
    settings?.lockRosterAfterGenerate === true && (tournament.matches?.length ?? 0) > 0;
  const namesEditable = settings?.playerNamesEditable !== false;

  const checkInQuery = useQuery({
    queryKey: ['check-in-status', slug],
    enabled: !!slug && requireCheckIn,
    refetchInterval: 60_000,
    queryFn: () => api<CheckInStatus>(`/t/${slug}/check-in/status`),
  });
  const checkIn = checkInQuery.data;

  const processEarly = useMutation({
    mutationFn: () =>
      api<{ checkedIn: number }>(`/tournaments/${tournament.id}/check-in/process-early`, {
        method: 'POST',
        token,
      }),
    onSuccess: () => {
      if (slug) {
        qc.invalidateQueries({ queryKey: ['tournament', slug] });
        qc.invalidateQueries({ queryKey: ['check-in-status', slug] });
      }
    },
  });

  if (!teams.length) {
    return (
      <div className="space-y-4">
        {canManage && token && (
          <SavedSquadTools tournamentId={tournament.id} slug={slug} token={token} teams={teams} />
        )}
        <p className="text-sm text-[var(--color-muted)]">No participants yet.</p>
      </div>
    );
  }

  const myTeam = userId ? teams.find((t) => t.registeredByUserId === userId) : undefined;
  const canSelfCheckIn =
    !!myTeam && !myTeam.checkedIn && !myTeam.withdrawn && (!checkIn || checkIn.isOpenNow);

  return (
    <div className="space-y-4">
      {canManage && token && (
        <SavedSquadTools tournamentId={tournament.id} slug={slug} token={token} teams={teams} />
      )}
    <div className="overflow-x-auto rounded-xl border border-[var(--color-line)]">
      {requireCheckIn && (
        <div className="flex flex-wrap items-center gap-3 border-b border-[var(--color-line)] bg-[var(--color-surface)]/40 px-4 py-2.5 text-xs">
          <span className="font-semibold uppercase tracking-wide text-[var(--color-muted)]">
            Check-in
          </span>
          {checkIn ? (
            <>
              <span
                className={
                  checkIn.isOpenNow
                    ? 'font-semibold text-[var(--color-ok)]'
                    : 'text-[var(--color-muted)]'
                }
              >
                {checkIn.isOpenNow
                  ? 'Open now'
                  : checkIn.opensAt
                    ? `Opens ${formatWhen(checkIn.opensAt)}`
                    : 'Not open yet'}
                {checkIn.closesAt ? ` · closes ${formatWhen(checkIn.closesAt)}` : ''}
              </span>
              <span className="text-[var(--color-muted)]">
                {checkIn.checkedInCount}/{checkIn.total} checked in
              </span>
            </>
          ) : (
            <span className="text-[var(--color-muted)]">Loading window…</span>
          )}
          {canManage && token && checkIn && checkIn.checkedInCount < checkIn.total && (
            <Button
              type="button"
              variant="secondary"
              className="ml-auto h-7 text-xs"
              disabled={processEarly.isPending}
              onClick={() => {
                if (confirm('Mark every active participant as checked in?')) {
                  processEarly.mutate();
                }
              }}
            >
              Process check-in early
            </Button>
          )}
        </div>
      )}
      <table className="w-full text-left text-sm sm:min-w-[480px]">
        <thead className="border-b border-[var(--color-line)] bg-[var(--color-surface)]/60">
          <tr>
            {!hideSeeds && (
              <th className="px-3 py-3 font-semibold text-[var(--color-muted)] sm:px-4">
                Seed
              </th>
            )}
            <th className="px-3 py-3 font-semibold text-[var(--color-muted)] sm:px-4">
              Participant
            </th>
            <th className="hidden px-4 py-3 font-semibold text-[var(--color-muted)] sm:table-cell">
              Players
            </th>
            <th className="px-3 py-3 font-semibold text-[var(--color-muted)] sm:px-4">
              Check-in
            </th>
            {showFairPlay && (
              <th className="px-3 py-3 font-semibold text-[var(--color-muted)] sm:px-4">
                Fair play
              </th>
            )}
            {canManage && token && (
              <th className="px-3 py-3 text-right font-semibold text-[var(--color-muted)] sm:px-4">
                Actions
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {teams.map((team) => (
            <ParticipantRow
              key={team.id}
              team={team}
              hideSeeds={hideSeeds}
              showFairPlay={showFairPlay}
              canManage={canManage}
              tournamentId={tournament.id}
              hasMatches={(tournament.matches?.length ?? 0) > 0}
              rosterLocked={rosterLocked}
              namesEditable={namesEditable}
              token={token}
              slug={slug}
            />
          ))}
        </tbody>
      </table>
      {userId && canSelfCheckIn && (
        <div className="border-t border-[var(--color-line)] p-3">
          <Button type="button" onClick={onCheckInSelf}>
            Check in my team
          </Button>
        </div>
      )}
      {userId && myTeam && !myTeam.checkedIn && !myTeam.withdrawn && checkIn && !checkIn.isOpenNow && (
        <p className="border-t border-[var(--color-line)] p-3 text-xs text-[var(--color-muted)]">
          Check-in for your team opens {checkIn.opensAt ? formatWhen(checkIn.opensAt) : 'later'}.
        </p>
      )}
    </div>
    </div>
  );
}

function SavedSquadTools({
  tournamentId,
  slug,
  token,
  teams,
}: {
  tournamentId: string;
  slug?: string;
  token: string;
  teams: Team[];
}) {
  const qc = useQueryClient();
  const [squadId, setSquadId] = useState('');
  const [saveFrom, setSaveFrom] = useState(teams[0]?.id ?? '');
  const [message, setMessage] = useState('');
  const squads = useQuery({
    queryKey: ['squads'],
    queryFn: () =>
      api<{ id: string; name: string; players: { name: string }[] }[]>('/squads', { token }),
  });

  const useSquad = useMutation({
    mutationFn: () =>
      api(`/squads/${squadId}/use/${tournamentId}`, { method: 'POST', token }),
    onSuccess: () => {
      setMessage('Team added from your saved squad.');
      if (slug) qc.invalidateQueries({ queryKey: ['tournament', slug] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  const saveSquad = useMutation({
    mutationFn: () => {
      const team = teams.find((item) => item.id === saveFrom);
      if (!team) throw new Error('Pick a team');
      return api('/squads', {
        method: 'POST',
        token,
        body: JSON.stringify({
          name: team.name,
          players: (team.players ?? []).map((player) => player.name),
        }),
      });
    },
    onSuccess: () => {
      setMessage('Saved. You can add this squad to the next tournament.');
      qc.invalidateQueries({ queryKey: ['squads'] });
    },
    onError: (err: Error) => setMessage(err.message),
  });

  return (
    <div className="rounded-xl border border-[var(--color-line)] p-4">
      <p className="text-sm font-medium">Reusable squads</p>
      <p className="mt-1 text-xs text-[var(--color-muted)]">
        Save a team once, then drop that same roster into another tournament.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <select
          className="h-10 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm"
          value={squadId}
          onChange={(e) => setSquadId(e.target.value)}
        >
          <option value="">Saved squads</option>
          {(squads.data ?? []).map((squad) => (
            <option key={squad.id} value={squad.id}>
              {squad.name}
              {squad.players.length ? ` (${squad.players.length})` : ''}
            </option>
          ))}
        </select>
        <Button type="button" disabled={!squadId || useSquad.isPending} onClick={() => useSquad.mutate()}>
          Add to this tournament
        </Button>
      </div>
      {teams.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          <select
            className="h-10 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2 text-sm"
            value={saveFrom}
            onChange={(e) => setSaveFrom(e.target.value)}
          >
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
          <Button type="button" variant="secondary" disabled={saveSquad.isPending} onClick={() => saveSquad.mutate()}>
            Save this team
          </Button>
        </div>
      )}
      {message && <p className="mt-2 text-xs text-[var(--color-muted)]">{message}</p>}
    </div>
  );
}

function ParticipantRow({
  team,
  hideSeeds,
  showFairPlay,
  canManage,
  tournamentId,
  hasMatches,
  rosterLocked,
  namesEditable,
  token,
  slug,
}: {
  team: Team;
  hideSeeds: boolean;
  showFairPlay?: boolean;
  canManage?: boolean;
  tournamentId?: string;
  hasMatches?: boolean;
  rosterLocked?: boolean;
  namesEditable?: boolean;
  token?: string;
  slug?: string;
}) {
  const qc = useQueryClient();
  const invalidate = () => {
    if (slug) {
      qc.invalidateQueries({ queryKey: ['tournament', slug] });
      qc.invalidateQueries({ queryKey: ['check-in-status', slug] });
      qc.invalidateQueries({ queryKey: ['registrations', tournamentId] });
    }
  };

  const checkInMutation = useMutation({
    mutationFn: async (checkedIn: boolean) => {
      if (!token || !tournamentId) return;
      return api(`/tournaments/${tournamentId}/teams/${team.id}/check-in`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ checkedIn }),
      });
    },
    onSuccess: invalidate,
  });

  const fairPlayMutation = useMutation({
    mutationFn: async (fairPlayPoints: number) => {
      if (!token || !tournamentId) return;
      return api(`/tournaments/${tournamentId}/teams/${team.id}/media`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ fairPlayPoints }),
      });
    },
    onSuccess: invalidate,
  });

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      if (!token || !tournamentId) return;
      return api<{ forfeitsRecorded: number }>(
        `/tournaments/${tournamentId}/teams/${team.id}/withdraw`,
        { method: 'POST', token },
      );
    },
    onSuccess: () => {
      setDeleteOpen(false);
      toast.success('Team deleted');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [teamName, setTeamName] = useState(team.name);
  const [playerNames, setPlayerNames] = useState<PlayerDraft[]>(() => playerDrafts(team));
  const [removedIds, setRemovedIds] = useState<string[]>([]);

  const saveTeam = useMutation({
    mutationFn: async () => {
      if (!token || !tournamentId) return;
      const name = teamName.trim();
      if (!name) throw new Error('Enter a team name');
      const kept = playerNames.map((player) => {
        const next = player.name.trim();
        if (!next) throw new Error('Enter every player name');
        if (player.id && namesEditable === false) return { id: player.id };
        return player.id ? { id: player.id, name: next } : { name: next };
      });
      const players = [
        ...removedIds.map((id) => ({ id, delete: true })),
        ...kept,
      ];
      return api(`/tournaments/${tournamentId}/teams/${team.id}/media`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ name, players }),
      });
    },
    onSuccess: () => {
      setEditOpen(false);
      toast.success('Team updated');
      invalidate();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reinstateMutation = useMutation({
    mutationFn: async () => {
      if (!token || !tournamentId) return;
      return api(`/tournaments/${tournamentId}/teams/${team.id}/reinstate`, {
        method: 'POST',
        token,
      });
    },
    onSuccess: invalidate,
    onError: (err: Error) => alert(err.message),
  });

  const players = team.players ?? [];
  const playerLine = players.length
    ? players.map((p) => (p.isCaptain ? `${p.name} (C)` : p.name)).join(', ')
    : '—';
  const withdrawn = team.withdrawn === true;
  return (
    <tr
      className={`border-b border-[var(--color-line)] last:border-0 ${withdrawn ? 'opacity-60' : ''}`}
    >
      {!hideSeeds && (
        <td className="px-3 py-3 font-mono text-[var(--color-muted)] sm:px-4">
          {team.seed ?? '—'}
        </td>
      )}
      <td className="min-w-0 px-3 py-3 sm:px-4">
        <div className="flex items-start gap-2 sm:items-center">
          {team.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={team.logoUrl}
              alt=""
              className="size-8 shrink-0 rounded-full object-cover"
            />
          ) : (
            <span
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{
                backgroundColor: team.poolColor ?? 'var(--color-accent)',
              }}
            >
              {team.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`font-semibold ${withdrawn ? 'line-through' : ''}`}>{team.name}</span>
              {withdrawn && (
                <span
                  className="rounded-full border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-danger)]"
                  title={team.withdrawnAt ? `Withdrawn ${formatWhen(team.withdrawnAt)}` : 'Withdrawn'}
                >
                  Withdrawn
                </span>
              )}
            </div>
            {players.length > 0 && (
              <p className="mt-0.5 text-xs text-[var(--color-muted)] sm:hidden">{playerLine}</p>
            )}
          </div>
        </div>
      </td>
      <td className="hidden px-4 py-3 text-[var(--color-muted)] sm:table-cell">
        {playerLine}
      </td>
      <td className="px-3 py-3 sm:px-4">
        {withdrawn ? (
          <span className="text-xs text-[var(--color-muted)]">—</span>
        ) : team.checkedIn ? (
          <span className="text-xs font-semibold text-[var(--color-ok)]">
            Checked in
          </span>
        ) : canManage && token ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => checkInMutation.mutate(true)}
            disabled={checkInMutation.isPending}
          >
            Check in
          </Button>
        ) : (
          <span className="text-xs text-[var(--color-muted)]">—</span>
        )}
      </td>
      {showFairPlay && canManage && token ? (
        <td className="px-3 py-3 sm:px-4">
          <input
            type="number"
            min={0}
            max={999}
            className="h-11 w-16 rounded-md border border-[var(--color-line)] px-2 py-1 text-base sm:h-8 sm:text-sm"
            defaultValue={team.fairPlayPoints ?? 0}
            onBlur={(e) => {
              const v = Number(e.target.value);
              if (v !== (team.fairPlayPoints ?? 0)) {
                fairPlayMutation.mutate(v);
              }
            }}
            title="Disciplinary points (lower ranks higher)"
          />
        </td>
      ) : showFairPlay ? (
        <td className="px-3 py-3 font-mono text-[var(--color-muted)] sm:px-4">
          {team.fairPlayPoints ?? 0}
        </td>
      ) : null}
      {canManage && token && (
        <td className="px-3 py-3 text-right sm:px-4">
          <div className="flex items-center justify-end gap-1">
            {withdrawn ? (
              <Button
                type="button"
                variant="secondary"
                className="h-8 text-xs"
                disabled={reinstateMutation.isPending}
                onClick={() => reinstateMutation.mutate()}
              >
                Reinstate
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  aria-label={`Edit ${team.name}`}
                  title="Edit"
                  onClick={() => {
                    setTeamName(team.name);
                    setPlayerNames(playerDrafts(team));
                    setRemovedIds([]);
                    setEditOpen(true);
                  }}
                >
                  <Pencil />
                </Button>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
                  aria-label={`Delete ${team.name}`}
                  title="Delete"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 />
                </Button>
              </>
            )}
          </div>
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit team</DialogTitle>
                <DialogDescription>Update the team name, and add, edit, or remove players.</DialogDescription>
              </DialogHeader>
              <div className="mt-4 space-y-3">
                <div>
                  <Label htmlFor={`team-name-${team.id}`}>Team name</Label>
                  <Input
                    id={`team-name-${team.id}`}
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                  />
                </div>
                {playerNames.map((player, index) => (
                  <div key={player.key}>
                    <Label htmlFor={`player-${player.key}`}>Player {index + 1}</Label>
                    <div className="mt-1 flex items-center gap-2">
                      <Input
                        id={`player-${player.key}`}
                        value={player.name}
                        disabled={rosterLocked || namesEditable === false}
                        onChange={(e) =>
                          setPlayerNames((current) =>
                            current.map((row) =>
                              row.key === player.key ? { ...row, name: e.target.value } : row,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="text-[var(--color-danger)] hover:text-[var(--color-danger)]"
                        aria-label={`Remove player ${index + 1}`}
                        title="Remove player"
                        disabled={rosterLocked}
                        onClick={() => {
                          setPlayerNames((current) => current.filter((row) => row.key !== player.key));
                          if (player.id) {
                            setRemovedIds((current) =>
                              current.includes(player.id!) ? current : [...current, player.id!],
                            );
                          }
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={rosterLocked || playerNames.length >= ORGANIZER_ROSTER_MAX}
                  onClick={() =>
                    setPlayerNames((current) => [
                      ...current,
                      { key: `new-${Date.now()}-${current.length}`, name: '' },
                    ])
                  }
                >
                  <Plus />
                  Add player
                </Button>
              </div>
              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  disabled={saveTeam.isPending}
                  onClick={() => saveTeam.mutate()}
                >
                  {saveTeam.isPending ? 'Saving…' : 'Save'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <DialogContent size="sm">
              <DialogHeader>
                <DialogTitle>Delete {team.name}?</DialogTitle>
                <DialogDescription>
                  {hasMatches
                    ? 'This team leaves the tournament. Remaining matches are recorded as wins for the opponents.'
                    : 'This team is removed from the tournament.'}
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" variant="secondary" onClick={() => setDeleteOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  disabled={withdrawMutation.isPending}
                  onClick={() => withdrawMutation.mutate()}
                >
                  {withdrawMutation.isPending ? 'Deleting…' : 'Delete'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </td>
      )}
    </tr>
  );
}
