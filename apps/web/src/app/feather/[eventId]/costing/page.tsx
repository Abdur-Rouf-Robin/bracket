'use client';

import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DayPlayers, dayTotal } from '@/components/feather/day-players';
import { FeatherShell } from '@/components/feather/feather-shell';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Check, ChevronDown, Pencil, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import {
  formatDay,
  formatMoney,
  todayInputValue,
  type FeatherCost,
  type FeatherCurrency,
  type FeatherPlayer,
  type FeatherSession,
} from '@/lib/feather';

const UNITS = [
  { value: 'BDT', label: 'BDT' },
  { value: 'USD', label: 'USD' },
];

function sessionTotal(session: FeatherSession) {
  return dayTotal(session.perPerson, session.players.length);
}

export default function FeatherCostingPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayInputValue);
  const [featherNumber, setFeatherNumber] = useState('');
  const [perPerson, setPerPerson] = useState('');
  const [currency, setCurrency] = useState<FeatherCurrency>('BDT');
  const [playerIds, setPlayerIds] = useState<string[]>([]);

  const players = useQuery({
    queryKey: ['feather', 'players', eventId],
    queryFn: () => api<FeatherPlayer[]>(`/feather/events/${eventId}/players`, { token }),
    enabled: !!token && !!eventId,
  });
  const sessions = useQuery({
    queryKey: ['feather', 'sessions', eventId],
    queryFn: () => api<FeatherSession[]>(`/feather/events/${eventId}/sessions`, { token }),
    enabled: !!token && !!eventId,
  });
  const costs = useQuery({
    queryKey: ['feather', 'costs', eventId],
    queryFn: () => api<FeatherCost[]>(`/feather/events/${eventId}/costs`, { token }),
    enabled: !!token && !!eventId,
  });
  const priced = [...(costs.data ?? [])].sort((a, b) => a.featherNumber - b.featherNumber);
  const featherOptions = priced.map((cost) => ({
    value: String(cost.featherNumber),
    label: `${cost.featherNumber} · ${formatMoney(cost.amount, cost.currency)}`,
  }));
  if (
    featherNumber &&
    !featherOptions.some((option) => option.value === featherNumber)
  ) {
    featherOptions.push({
      value: featherNumber,
      label: `${featherNumber} · add it on Feather Cost`,
    });
  }

  function resetForm() {
    setEditingId(null);
    setDate(todayInputValue());
    setFeatherNumber('');
    setPerPerson('');
    setCurrency('BDT');
    setPlayerIds([]);
  }

  function loadSession(session: FeatherSession) {
    setEditingId(session.id);
    setDate(session.date);
    setFeatherNumber(String(session.featherNumber));
    setPerPerson(String(session.perPerson));
    setCurrency(session.currency);
    setPlayerIds(session.players.map((player) => player.id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const save = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({
        date,
        featherNumber: Number(featherNumber),
        perPerson: Number(perPerson),
        currency,
        playerIds,
      });
      if (editingId) {
        return api(`/feather/sessions/${editingId}`, { method: 'PATCH', token, body });
      }
      return api(`/feather/events/${eventId}/sessions`, { method: 'POST', token, body });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Costing updated' : 'Costing added');
      const keepDate = date;
      resetForm();
      setDate(keepDate);
      void qc.invalidateQueries({ queryKey: ['feather'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      api(`/feather/sessions/${id}`, { method: 'DELETE', token }),
    onSuccess: (_data, id) => {
      if (editingId === id) resetForm();
      toast.success('Costing removed');
      void qc.invalidateQueries({ queryKey: ['feather'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const feathers = Number(featherNumber);
    const cost = Number(perPerson);
    if (!date || date > todayInputValue()) {
      toast.error('Pick today or an earlier day');
      return;
    }
    if (!priced.some((cost) => cost.featherNumber === feathers)) {
      toast.error('Choose a feather number from Feather Cost');
      return;
    }
    if (!Number.isFinite(cost) || cost <= 0) {
      toast.error('Enter the cost per person');
      return;
    }
    if (playerIds.length === 0) {
      toast.error('Select who played');
      return;
    }
    save.mutate();
  }

  const columns: Column<FeatherSession>[] = [
    { id: 'date', header: copy.date, className: 'whitespace-nowrap', cell: (row) => formatDay(row.date) },
    {
      id: 'feathers',
      header: copy.featherWord,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{row.featherNumber}</span>,
    },
    {
      id: 'cost',
      header: copy.perPerson,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className="tabular-nums font-semibold">
          {formatMoney(row.perPerson, row.currency)}
        </span>
      ),
    },
    {
      id: 'count',
      header: copy.players,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{row.players.length}</span>,
    },
    {
      id: 'total',
      header: copy.totalCost,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className="tabular-nums font-semibold">
          {formatMoney(sessionTotal(row), row.currency)}
        </span>
      ),
    },
    {
      id: 'names',
      header: copy.namesWord,
      cell: (row) => <DayPlayers players={row.players} />,
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      cell: (row) => (
        <span className="inline-flex gap-1">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Edit" title="Edit" onClick={() => loadSession(row)}>
            <Pencil />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-[var(--color-danger)]"
            aria-label="Delete"
            title="Delete"
            disabled={remove.isPending}
            onClick={() => {
              if (window.confirm(`Remove the costing for ${formatDay(row.date)}?`)) {
                remove.mutate(row.id);
              }
            }}
          >
            <Trash2 />
          </Button>
        </span>
      ),
    },
  ];

  return (
    <FeatherShell eventId={eventId}>
      <PageHeader
        eyebrow="Feather"
        title="Add Costing"
        description="Pick today or an earlier day, then a feather number you already priced on Feather Cost. The per-person amount is added to each selected player."
      />

      <form onSubmit={onSubmit} className="card mt-8 space-y-5 p-4 md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="cost-date">{copy.date}</Label>
            <Input
              id="cost-date"
              type="date"
              required
              max={todayInputValue()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="feather-number">{copy.featherNumber}</Label>
            {costs.isLoading || !token ? (
              <p className="mt-2 text-sm text-[var(--color-muted)]">Loading feather numbers…</p>
            ) : priced.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-muted)]">
                Add feather numbers on{' '}
                <Link href={`/feather/${eventId}/cost`} className="text-[var(--color-accent)]">
                  Feather Cost
                </Link>{' '}
                first.
              </p>
            ) : (
              <Select
                value={featherNumber}
                onChange={(value) => {
                  setFeatherNumber(value);
                  const match = priced.find((cost) => String(cost.featherNumber) === value);
                  if (match) setCurrency(match.currency);
                }}
                placeholder="Choose a feather"
                options={featherOptions}
              />
            )}
          </div>
          <div>
            <Label htmlFor="per-person">{copy.perPerson}</Label>
            <Input
              id="per-person"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              required
              value={perPerson}
              onChange={(e) => setPerPerson(e.target.value)}
              placeholder="15"
            />
          </div>
          <div>
            <Label htmlFor="cost-unit">{copy.unit}</Label>
            <Select
              value={currency}
              onChange={(value) => setCurrency(value as FeatherCurrency)}
              options={UNITS}
            />
          </div>
        </div>

        <div>
          <Label>{copy.whoPlayed}</Label>
          {players.isLoading || !token ? (
            <p className="mt-2 text-sm text-[var(--color-muted)]">Loading players…</p>
          ) : (players.data ?? []).length === 0 ? (
            <p className="mt-2 text-sm text-[var(--color-muted)]">
              Add players first on{' '}
              <Link href={`/feather/${eventId}/money`} className="text-[var(--color-accent)]">
                Add Money
              </Link>
              .
            </p>
          ) : (
            <PlayerPicker
              players={players.data ?? []}
              selected={playerIds}
              onChange={setPlayerIds}
            />
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : editingId ? 'Update costing' : 'Add costing'}
          </Button>
          {editingId && (
            <Button type="button" variant="secondary" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <h2 className="font-display mb-3 mt-10 text-lg font-bold">{copy.previousDays}</h2>
      <DataTable
        columns={columns}
        rows={sessions.data ?? []}
        rowKey={(row) => row.id}
        loading={sessions.isLoading || !token}
        emptyMessage={copy.noCostingYet}
      />
    </FeatherShell>
  );
}

function PlayerPicker({
  players,
  selected,
  onChange,
}: {
  players: FeatherPlayer[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const chosen = players.filter((player) => selected.includes(player.id));
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? players.filter((player) => player.name.toLowerCase().includes(needle))
    : players;

  useEffect(() => {
    if (!open) return;
    function onDoc(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  }

  return (
    <div ref={rootRef} className="relative mt-2">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((value) => !value)}
        className="field-select flex w-full items-center justify-between gap-2 text-left"
      >
        <span className={chosen.length ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]'}>
          {chosen.length === 0
            ? 'Choose players'
            : `${chosen.length} player${chosen.length === 1 ? '' : 's'} selected`}
        </span>
        <ChevronDown className={`size-4 text-[var(--color-muted)] transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id={listId} role="listbox" aria-multiselectable="true" className="dropdown-panel z-30">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault();
            }}
            placeholder="Search players"
            aria-label="Search players"
            className="mb-1 w-full rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-accent)]"
          />
          <div className="mb-1 flex items-center justify-between px-1 text-xs">
            <button
              type="button"
              className="font-semibold text-[var(--color-accent)]"
              onClick={() => {
                const ids = new Set(selected);
                for (const player of shown) ids.add(player.id);
                onChange([...ids]);
              }}
            >
              Select shown
            </button>
            <button
              type="button"
              className="text-[var(--color-muted)] hover:text-[var(--color-ink)]"
              onClick={() => onChange([])}
            >
              Clear
            </button>
          </div>
          {shown.length === 0 ? (
            <p className="px-2 py-2 text-sm text-[var(--color-muted)]">No players match.</p>
          ) : (
            shown.map((player) => {
              const on = selected.includes(player.id);
              return (
                <button
                  key={player.id}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className="dropdown-item flex w-full items-center gap-2 text-left"
                  onClick={() => toggle(player.id)}
                >
                  <span
                    className={`inline-flex size-4 shrink-0 items-center justify-center rounded border ${
                      on
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-fg)]'
                        : 'border-[var(--color-line)]'
                    }`}
                  >
                    {on && <Check className="size-3" />}
                  </span>
                  <span className="min-w-0 truncate">{player.name}</span>
                </button>
              );
            })
          )}
        </div>
      )}
      {chosen.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {chosen.map((player) => (
            <li key={player.id}>
              <button
                type="button"
                className="inline-flex min-h-10 max-w-full items-center gap-1 rounded-full border border-[var(--color-line)] bg-[var(--color-surface)] px-3 py-2 text-xs font-medium"
                onClick={() => toggle(player.id)}
              >
                <span className="truncate">{player.name}</span>
                <X className="size-3 shrink-0 text-[var(--color-muted)]" />
                <span className="sr-only">Remove {player.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
