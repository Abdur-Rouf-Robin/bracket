'use client';

import { FormEvent, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ImportPlayers } from '@/components/import-players';
import { FeatherShell } from '@/components/feather/feather-shell';

const PlayerGrid = dynamic(
  () => import('@/components/feather/player-grid').then((mod) => mod.PlayerGrid),
  { ssr: false, loading: () => null },
);
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import type { FeatherEvent, FeatherPlayer } from '@/lib/feather';

export default function FeatherMoneyPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['feather', 'players', eventId],
    queryFn: () => api<FeatherPlayer[]>(`/feather/events/${eventId}/players`, { token }),
    enabled: !!token && !!eventId,
  });
  const events = useQuery({
    queryKey: ['feather', 'events'],
    queryFn: () => api<FeatherEvent[]>('/feather/events', { token }),
    enabled: !!token,
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ['feather'] });
  }

  const add = useMutation({
    mutationFn: (playerName: string) =>
      api<FeatherPlayer>(`/feather/events/${eventId}/players`, {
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
      api(`/feather/players/${input.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ name: input.name }),
      }),
    onSuccess: () => {
      toast.success(copy.playerUpdated);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/feather/players/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.playerRemoved);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bring = useMutation({
    mutationFn: (input: { sourceEventId?: string; names: string[] }) =>
      api(`/feather/events/${eventId}/players/import`, {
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

  function openPlayer(row: FeatherPlayer) {
    router.push(`/feather/${eventId}/money/${row.id}`);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    add.mutate(next);
  }

  return (
    <FeatherShell eventId={eventId}>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display mr-auto text-2xl font-bold">{copy.players}</h1>
          <form onSubmit={submit} className="flex items-center gap-2">
            <Input
              id="player-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={copy.playerName}
              maxLength={40}
              aria-label={copy.playerName}
              className="h-9 w-40 sm:w-52"
            />
            <Button
              type="submit"
              size="icon"
              aria-label={copy.addPlayer}
              title={copy.addPlayer}
              disabled={add.isPending || name.trim().length < 1}
            >
              <Plus />
            </Button>
          </form>
          <Input
            id="player-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={copy.search}
            aria-label={copy.search}
            className="h-9 w-36 sm:w-48"
          />
        </div>
        {error && (
          <p className="text-sm text-[var(--color-danger)]">
            {error instanceof Error ? error.message : 'Could not load players'}
          </p>
        )}
        <div className="min-h-0 flex-1">
          {isLoading || !token ? (
            <p className="text-sm text-[var(--color-muted)]">{copy.loadingPlayers}</p>
          ) : (
            <PlayerGrid
              rows={data}
              quickFilter={search}
              renaming={rename.isPending}
              onOpen={openPlayer}
              onRename={(row, next) => rename.mutate({ id: row.id, name: next })}
              onDelete={(row) => {
                if (window.confirm(copy.removePlayerMoney)) {
                  remove.mutate(row.id);
                }
              }}
            />
          )}
        </div>
        <ImportPlayers
          events={events.data ?? []}
          currentId={eventId}
          pending={bring.isPending}
          loadNames={async (sourceId) => {
            const rows = await api<FeatherPlayer[]>(`/feather/events/${sourceId}/players`, { token });
            return rows.map((row) => row.name);
          }}
          onImport={(sourceEventId, names) =>
            bring.mutate(sourceEventId ? { sourceEventId, names } : { names })
          }
        />
      </div>
    </FeatherShell>
  );
}
