'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FeatherShell } from '@/components/feather/feather-shell';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { Pencil, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatDay,
  formatMoney,
  todayInputValue,
  type FeatherCurrency,
  type FeatherPlayer,
  type FeatherSession,
} from '@/lib/feather';

const UNITS = [
  { value: 'BDT', label: 'BDT' },
  { value: 'USD', label: 'USD' },
];

export default function FeatherCostingPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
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

  function togglePlayer(id: string, checked: boolean) {
    setPlayerIds((current) =>
      checked ? [...current, id] : current.filter((item) => item !== id),
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const feathers = Number(featherNumber);
    const cost = Number(perPerson);
    if (!date || date > todayInputValue()) {
      toast.error('Pick today or an earlier day');
      return;
    }
    if (!Number.isInteger(feathers) || feathers < 1) {
      toast.error('Enter how many feathers were used');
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
    { id: 'date', header: 'Date', cell: (row) => formatDay(row.date) },
    {
      id: 'feathers',
      header: 'Feathers',
      align: 'right',
      hideBelow: 'sm',
      cell: (row) => <span className="tabular-nums">{row.featherNumber}</span>,
    },
    {
      id: 'players',
      header: 'Players',
      cell: (row) => row.players.map((player) => player.name).join(', '),
    },
    {
      id: 'cost',
      header: 'Per person',
      align: 'right',
      cell: (row) => (
        <span className="tabular-nums font-semibold">
          {formatMoney(row.perPerson, row.currency)}
        </span>
      ),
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
        description="Pick today or an earlier day. Add the feather count, who played, and the cost for each person. That amount is added to each selected player."
      />

      <form onSubmit={onSubmit} className="card mt-8 space-y-5 p-4 md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="cost-date">Date</Label>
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
            <Label htmlFor="feather-number">Feather number</Label>
            <Input
              id="feather-number"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={featherNumber}
              onChange={(e) => setFeatherNumber(e.target.value)}
              placeholder="12"
            />
          </div>
          <div>
            <Label htmlFor="per-person">Per person</Label>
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
            <Label htmlFor="cost-unit">Unit</Label>
            <Select
              value={currency}
              onChange={(value) => setCurrency(value as FeatherCurrency)}
              options={UNITS}
            />
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-[var(--color-muted)]">Who played</legend>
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
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(players.data ?? []).map((player) => {
                const checked = playerIds.includes(player.id);
                return (
                  <li key={player.id}>
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-[var(--color-line)] px-3 py-2 text-sm font-medium hover:bg-[var(--color-surface)]">
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) => togglePlayer(player.id, value === true)}
                      />
                      {player.name}
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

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

      <h2 className="font-display mb-3 mt-10 text-lg font-bold">Previous days</h2>
      <DataTable
        columns={columns}
        rows={sessions.data ?? []}
        rowKey={(row) => row.id}
        loading={sessions.isLoading || !token}
        emptyMessage="No costing yet. The days you save show up here."
      />
    </FeatherShell>
  );
}
