'use client';

import { FormEvent, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FeatherShell } from '@/components/feather/feather-shell';

const PlayerGrid = dynamic(
  () => import('@/components/feather/player-grid').then((mod) => mod.PlayerGrid),
  { ssr: false, loading: () => <p className="text-sm text-[var(--color-muted)]">Loading players…</p> },
);
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import type { FeatherPlayer } from '@/lib/feather';

export default function FeatherMoneyPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['feather', 'players', eventId],
    queryFn: () => api<FeatherPlayer[]>(`/feather/events/${eventId}/players`, { token }),
    enabled: !!token && !!eventId,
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
      toast.success('Player added');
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
      toast.success('Player updated');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/feather/players/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Player removed');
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
          <h1 className="font-display mr-auto text-2xl font-bold">Players</h1>
          <form onSubmit={submit} className="flex items-center gap-2">
            <Input
              id="player-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Player name"
              maxLength={40}
              aria-label="Player name"
              className="h-9 w-40 sm:w-52"
            />
            <Button
              type="submit"
              size="icon"
              aria-label="Add player"
              title="Add player"
              disabled={add.isPending || name.trim().length < 1}
            >
              <Plus />
            </Button>
          </form>
          <Input
            id="player-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search"
            aria-label="Search players"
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
            <p className="text-sm text-[var(--color-muted)]">Loading players…</p>
          ) : (
            <PlayerGrid
              rows={data}
              quickFilter={search}
              renaming={rename.isPending}
              onOpen={openPlayer}
              onRename={(row, next) => rename.mutate({ id: row.id, name: next })}
              onDelete={(row) => {
                if (window.confirm(`Remove ${row.name} and their money entries in this event?`)) {
                  remove.mutate(row.id);
                }
              }}
            />
          )}
        </div>
      </div>
    </FeatherShell>
  );
}
