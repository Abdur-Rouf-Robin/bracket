'use client';

import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ImportPlayers } from '@/components/import-players';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';

type Player = { id: string; name: string };
type EventRow = { id: string; name: string; roster?: Player[]; playerCount?: number };

export function RosterEditor({
  eventId,
  players,
  sport = 'football',
}: {
  eventId: string;
  players: Player[];
  sport?: 'football' | 'badminton';
}) {
  const { token } = useAuth();
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const events = useQuery({
    queryKey: [`${sport}-events`],
    queryFn: () => api<EventRow[]>(`/${sport}/events`, { token }),
    enabled: !!token,
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: [`${sport}-event`, eventId] });
    void qc.invalidateQueries({ queryKey: [`${sport}-events`] });
  }

  const add = useMutation({
    mutationFn: (playerName: string) =>
      api(`/${sport}/events/${eventId}/players`, {
        method: 'POST',
        token,
        body: JSON.stringify({ name: playerName }),
      }),
    onSuccess: () => {
      setName('');
      toast.success(copy.playerAdded);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const rename = useMutation({
    mutationFn: (input: { id: string; name: string }) =>
      api(`/${sport}/events/${eventId}/players/${input.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ name: input.name }),
      }),
    onSuccess: () => {
      setEditing(null);
      toast.success(copy.playerUpdated);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/${sport}/events/${eventId}/players/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.playerRemoved);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bring = useMutation({
    mutationFn: (input: { sourceEventId?: string; names: string[] }) =>
      api(`/${sport}/events/${eventId}/players/import`, {
        method: 'POST',
        token,
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      toast.success(copy.playerAdded);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    add.mutate(next);
  }

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-display mr-auto text-lg font-bold">{copy.players}</h2>
        <form onSubmit={submit} className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={copy.playerName}
            aria-label={copy.playerName}
            maxLength={40}
            className="h-9 w-40 sm:w-52"
          />
          <Button type="submit" size="icon" aria-label={copy.addPlayer} disabled={add.isPending || !name.trim()}>
            <Plus />
          </Button>
        </form>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {players.map((player) => (
          <li key={player.id} className="flex items-center gap-1 rounded-full border border-[var(--color-line)] px-2 py-1 text-sm">
            {editing === player.id ? (
              <Input
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="h-8 w-32"
                maxLength={40}
                aria-label={copy.edit}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    const next = draft.trim();
                    if (next) rename.mutate({ id: player.id, name: next });
                  }
                }}
              />
            ) : (
              <span className="px-1">{player.name}</span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={copy.edit}
              onClick={() => {
                if (editing === player.id) {
                  const next = draft.trim();
                  if (next) rename.mutate({ id: player.id, name: next });
                  return;
                }
                setEditing(player.id);
                setDraft(player.name);
              }}
            >
              <Pencil />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={copy.playerRemoved}
              onClick={() => {
                if (window.confirm(copy.removePlayerMoney)) remove.mutate(player.id);
              }}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <ImportPlayers
        events={(events.data ?? []).map((row) => ({
          id: row.id,
          name: row.name,
          playerCount: row.roster?.length ?? row.playerCount,
        }))}
        currentId={eventId}
        pending={bring.isPending}
        loadNames={async (sourceId) => {
          if (sourceId === eventId) return [];
          const cached = events.data?.find((row) => row.id === sourceId);
          if (cached?.roster) return cached.roster.map((player) => player.name);
          const source = await api<EventRow>(`/${sport}/events/${sourceId}`, { token });
          return (source.roster ?? []).map((player) => player.name);
        }}
        onImport={(sourceEventId, names) =>
          bring.mutate(sourceEventId ? { sourceEventId, names } : { names })
        }
      />
    </section>
  );
}
