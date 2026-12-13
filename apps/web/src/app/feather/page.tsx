'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FeatherShell } from '@/components/feather/feather-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useBoardCopy } from '@/lib/board-copy';
import { useAuth } from '@/lib/auth';
import type { FeatherEvent } from '@/lib/feather';
import { Plus, Trash2 } from 'lucide-react';

export default function FeatherEventsPage() {
  const { token } = useAuth();
  const copy = useBoardCopy();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['feather', 'events'],
    queryFn: () => api<FeatherEvent[]>('/feather/events', { token }),
    enabled: !!token,
  });

  const create = useMutation({
    mutationFn: (eventName: string) =>
      api<FeatherEvent>('/feather/events', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: eventName }),
      }),
    onSuccess: (event) => {
      setName('');
      toast.success(copy.eventCreated);
      void qc.invalidateQueries({ queryKey: ['feather', 'events'] });
      router.push(`/feather/${event.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/feather/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.eventRemoved);
      void qc.invalidateQueries({ queryKey: ['feather'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    create.mutate(next);
  }

  return (
    <FeatherShell>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display mr-auto text-2xl font-bold">{copy.events}</h1>
        <form onSubmit={submit} className="flex items-center gap-2">
          <Input
            id="event-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={copy.eventName}
            maxLength={60}
            aria-label={copy.eventName}
            className="h-9 w-44 sm:w-56"
          />
          <Button
            type="submit"
            size="icon"
            aria-label={copy.addEvent}
            title={copy.addEvent}
            disabled={create.isPending || name.trim().length < 1}
          >
            <Plus />
          </Button>
        </form>
      </div>
      {error && (
        <p className="mt-3 text-sm text-[var(--color-danger)]">
          {error instanceof Error ? error.message : 'Could not load events'}
        </p>
      )}
      {isLoading || !token ? (
        <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loadingEvents}</p>
      ) : data.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.noEvents}</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data.map((event) => {
            const players = event.playerCount ?? 0;
            return (
              <li key={event.id} className="card card-hover flex items-center gap-2 p-3">
                <Link href={`/feather/${event.id}`} className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{event.name}</p>
                  <p className="text-xs text-[var(--color-muted)]">
                    {players} {players === 1 ? 'player' : 'players'}
                  </p>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-[var(--color-danger)]"
                  aria-label={`Delete ${event.name}`}
                  title="Delete"
                  disabled={remove.isPending}
                  onClick={() => {
                    if (window.confirm(`Remove ${event.name}? Players, money and costing for this event are deleted.`)) {
                      remove.mutate(event.id);
                    }
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </FeatherShell>
  );
}
