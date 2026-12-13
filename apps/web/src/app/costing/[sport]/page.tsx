'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LedgerShell } from '@/components/ledger/ledger-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import { useCricketCopy } from '@/lib/cricket-copy';
import { asLedgerSport, type LedgerEvent } from '@/lib/ledger';

export default function LedgerEventsPage() {
  const params = useParams<{ sport: string }>();
  const sport = asLedgerSport(params.sport);
  const copy = useBoardCopy();
  const sportName = useCricketCopy();
  const blurb = sport === 'football' ? copy.footballBlurb : copy.cricketBlurb;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const { data = [], isLoading, error } = useQuery({
    queryKey: ['ledger', sport, 'events'],
    queryFn: () => api<LedgerEvent[]>(`/costing/${sport}/events`, { token }),
    enabled: !!token,
  });

  const create = useMutation({
    mutationFn: (eventName: string) =>
      api<LedgerEvent>(`/costing/${sport}/events`, {
        method: 'POST',
        token,
        body: JSON.stringify({ name: eventName }),
      }),
    onSuccess: (event) => {
      setName('');
      toast.success('Event created');
      void qc.invalidateQueries({ queryKey: ['ledger', sport, 'events'] });
      router.push(`/costing/${sport}/${event.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/costing/${sport}/events/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Event removed');
      void qc.invalidateQueries({ queryKey: ['ledger', sport] });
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
    <LedgerShell sport={sport}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display mr-auto text-2xl font-bold">{sportName[sport]}</h1>
        <form onSubmit={submit} className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={copy.eventName}
            maxLength={60}
            aria-label="Event name"
            className="h-9 w-44 sm:w-56"
          />
          <Button type="submit" size="icon" aria-label="Add event" disabled={create.isPending || !name.trim()}>
            <Plus />
          </Button>
        </form>
      </div>
      <p className="mt-2 text-sm text-[var(--color-muted)]">{blurb}</p>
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
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((event) => (
            <li key={event.id} className="card card-hover flex items-center gap-2 p-3">
              <Link href={`/costing/${sport}/${event.id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold">{event.name}</p>
                <p className="truncate text-xs text-[var(--color-muted)]">
                  {event.playerCount ?? 0} player{(event.playerCount ?? 0) === 1 ? '' : 's'}
                  {' · '}
                  {event.costCount ?? 0} cost{(event.costCount ?? 0) === 1 ? '' : 's'}
                </p>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-[var(--color-danger)]"
                aria-label={`Delete ${event.name}`}
                disabled={remove.isPending}
                onClick={() => {
                  if (window.confirm(`Remove ${event.name}? Money and costs in it are deleted.`)) remove.mutate(event.id);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </LedgerShell>
  );
}
