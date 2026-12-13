'use client';

import { FormEvent, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ImportPlayers } from '@/components/import-players';
import { LedgerShell } from '@/components/ledger/ledger-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import { formatDay, formatMoney, todayInputValue, type FeatherCurrency } from '@/lib/feather';
import { asLedgerSport, type LedgerDeposit, type LedgerPlayer } from '@/lib/ledger';

export default function LedgerMoneyPage() {
  const params = useParams<{ sport: string; eventId: string }>();
  const sport = asLedgerSport(params.sport);
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [date, setDate] = useState(todayInputValue);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<FeatherCurrency>('BDT');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const events = useQuery({
    queryKey: ['ledger', sport, 'events'],
    queryFn: () => api<Array<{ id: string; name: string; playerCount?: number }>>(`/costing/${sport}/events`, { token }),
    enabled: !!token,
  });

  const players = useQuery({
    queryKey: ['ledger', sport, 'players', eventId],
    queryFn: () => api<LedgerPlayer[]>(`/costing/${sport}/events/${eventId}/players`, { token }),
    enabled: !!token && !!eventId,
  });
  const deposits = useQuery({
    queryKey: ['ledger', sport, 'deposits', eventId],
    queryFn: () => api<LedgerDeposit[]>(`/costing/${sport}/events/${eventId}/deposits`, { token }),
    enabled: !!token && !!eventId,
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ['ledger', sport] });
  }

  const addPlayer = useMutation({
    mutationFn: (playerName: string) =>
      api(`/costing/${sport}/events/${eventId}/players`, {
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

  const addMoney = useMutation({
    mutationFn: (id: string) =>
      api(`/costing/${sport}/players/${id}/deposits`, {
        method: 'POST',
        token,
        body: JSON.stringify({ date, amount: Number(amount), currency }),
      }),
    onSuccess: () => {
      setAmount('');
      toast.success('Money added');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removePlayer = useMutation({
    mutationFn: (id: string) => api(`/costing/${sport}/players/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success(copy.playerRemoved);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeDeposit = useMutation({
    mutationFn: (id: string) => api(`/costing/${sport}/deposits/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Entry removed');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const renamePlayer = useMutation({
    mutationFn: (input: { id: string; name: string }) =>
      api(`/costing/${sport}/players/${input.id}`, {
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

  const bring = useMutation({
    mutationFn: (input: { sourceEventId?: string; names: string[] }) =>
      api(`/costing/${sport}/events/${eventId}/players/import`, {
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

  const people = players.data ?? [];
  const chosen = playerId || people[0]?.id || '';

  function submitPlayer(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    if (!next) return;
    addPlayer.mutate(next);
  }

  function submitMoney(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!chosen || !date || !Number.isFinite(value) || value <= 0) {
      toast.error('Choose a person, a date, and an amount greater than 0');
      return;
    }
    if (date > todayInputValue()) {
      toast.error('Date cannot be in the future');
      return;
    }
    addMoney.mutate(chosen);
  }

  return (
    <LedgerShell sport={sport} eventId={eventId}>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="font-display mr-auto text-2xl font-bold">{copy.addMoney}</h1>
        <form onSubmit={submitPlayer} className="flex items-center gap-2">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={copy.playerName}
            maxLength={40}
            aria-label={copy.playerName}
            className="h-9 w-40 sm:w-52"
          />
          <Button type="submit" size="icon" aria-label={copy.addPlayer} disabled={addPlayer.isPending || !name.trim()}>
            <Plus />
          </Button>
        </form>
      </div>

      <form onSubmit={submitMoney} className="mt-4 grid gap-3 rounded-xl border border-[var(--color-line)] p-4 sm:grid-cols-4 sm:items-end">
        <div>
          <Label>{copy.person}</Label>
          <Select
            className="mt-1"
            value={chosen}
            onChange={setPlayerId}
            placeholder="Add a person first"
            options={people.map((player) => ({ value: player.id, label: player.name }))}
          />
        </div>
        <div>
          <Label htmlFor="money-date">{copy.date}</Label>
          <Input id="money-date" type="date" value={date} max={todayInputValue()} onChange={(event) => setDate(event.target.value)} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="money-amount">{copy.amount}</Label>
          <Input id="money-amount" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1" />
        </div>
        <div className="flex items-end gap-2">
          <Select
            value={currency}
            onChange={(value) => setCurrency(value as FeatherCurrency)}
            options={[
              { value: 'BDT', label: 'BDT' },
              { value: 'USD', label: 'USD' },
            ]}
          />
          <Button type="submit" disabled={addMoney.isPending || !chosen}>
            {copy.add}
          </Button>
        </div>
      </form>

      <ul className="mt-4 space-y-2">
        {(deposits.data ?? []).map((deposit) => (
          <li key={deposit.id} className="flex items-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">{deposit.playerName}</span>
              {' · '}
              {formatDay(deposit.date)}
              {' · '}
              {formatMoney(deposit.amount, deposit.currency)}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-[var(--color-danger)]"
              aria-label={`Remove ${deposit.playerName} ${deposit.amount}`}
              onClick={() => removeDeposit.mutate(deposit.id)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      {people.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-2">
          {people.map((player) => (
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
                      if (next) renamePlayer.mutate({ id: player.id, name: next });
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
                    if (next) renamePlayer.mutate({ id: player.id, name: next });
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
                  if (window.confirm(copy.removePlayerMoney)) removePlayer.mutate(player.id);
                }}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <ImportPlayers
        events={events.data ?? []}
        currentId={eventId}
        pending={bring.isPending}
        loadNames={async (sourceId) => {
          const rows = await api<Array<{ name: string }>>(`/costing/${sport}/events/${sourceId}/players`, { token });
          return rows.map((row) => row.name);
        }}
        onImport={(sourceEventId, names) =>
          bring.mutate(sourceEventId ? { sourceEventId, names } : { names })
        }
      />
    </LedgerShell>
  );
}
