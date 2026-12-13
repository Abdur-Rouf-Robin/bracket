'use client';

import { FormEvent, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Trash2 } from 'lucide-react';
import { DayPlayers } from '@/components/feather/day-players';
import { FeatherShell } from '@/components/feather/feather-shell';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { StatCard } from '@/components/ui/stat-card';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { featherCountLine, useBoardCopy } from '@/lib/board-copy';
import {
  formatDay,
  formatMoney,
  type FeatherCost,
  type FeatherCurrency,
  type FeatherSession,
} from '@/lib/feather';

const UNITS = [
  { value: 'BDT', label: 'BDT' },
  { value: 'USD', label: 'USD' },
];

function money(value: number) {
  return Math.round(value * 100) / 100;
}

function collectedOf(session: FeatherSession) {
  return money(session.perPerson * session.players.length);
}

export default function FeatherCostPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [featherNumber, setFeatherNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<FeatherCurrency>('BDT');

  const costs = useQuery({
    queryKey: ['feather', 'costs', eventId],
    queryFn: () => api<FeatherCost[]>(`/feather/events/${eventId}/costs`, { token }),
    enabled: !!token && !!eventId,
  });
  const sessions = useQuery({
    queryKey: ['feather', 'sessions', eventId],
    queryFn: () => api<FeatherSession[]>(`/feather/events/${eventId}/sessions`, { token }),
    enabled: !!token && !!eventId,
  });

  function resetForm() {
    setEditingId(null);
    setFeatherNumber('');
    setAmount('');
    setCurrency('BDT');
  }

  function loadCost(cost: FeatherCost) {
    setEditingId(cost.id);
    setFeatherNumber(String(cost.featherNumber));
    setAmount(String(cost.amount));
    setCurrency(cost.currency);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const save = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({
        featherNumber: Number(featherNumber),
        amount: Number(amount),
        currency,
      });
      if (editingId) {
        return api(`/feather/costs/${editingId}`, { method: 'PATCH', token, body });
      }
      return api(`/feather/events/${eventId}/costs`, { method: 'POST', token, body });
    },
    onSuccess: () => {
      toast.success(editingId ? 'Feather cost updated' : 'Feather cost added');
      resetForm();
      void qc.invalidateQueries({ queryKey: ['feather'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/feather/costs/${id}`, { method: 'DELETE', token }),
    onSuccess: (_data, id) => {
      if (editingId === id) resetForm();
      toast.success('Feather cost removed');
      void qc.invalidateQueries({ queryKey: ['feather'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const number = Number(featherNumber);
    const cost = Number(amount);
    if (!Number.isInteger(number) || number < 1) {
      toast.error('Enter the feather number');
      return;
    }
    if (!Number.isFinite(cost) || cost <= 0) {
      toast.error('Enter the cost of this feather');
      return;
    }
    save.mutate();
  }

  const columns: Column<FeatherCost>[] = [
    {
      id: 'number',
      header: copy.featherWord,
      cell: (row) => <span className="tabular-nums font-semibold">{row.featherNumber}</span>,
    },
    {
      id: 'cost',
      header: copy.cost,
      align: 'right',
      cell: (row) => (
        <span className="tabular-nums font-semibold">{formatMoney(row.amount, row.currency)}</span>
      ),
    },
    {
      id: 'actions',
      header: '',
      align: 'right',
      cell: (row) => (
        <span className="inline-flex gap-1">
          <Button type="button" variant="ghost" size="icon-sm" aria-label="Edit" title="Edit" onClick={() => loadCost(row)}>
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
              if (window.confirm(`Remove the cost for feather ${row.featherNumber}?`)) {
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

  const currencies = useMemo(() => {
    const found = new Set<FeatherCurrency>();
    for (const cost of costs.data ?? []) found.add(cost.currency);
    for (const session of sessions.data ?? []) found.add(session.currency);
    const list: FeatherCurrency[] = [];
    if (found.has('BDT') || found.size === 0) list.push('BDT');
    if (found.has('USD')) list.push('USD');
    return list;
  }, [costs.data, sessions.data]);

  const ready = !!token && !costs.isLoading && !sessions.isLoading;

  return (
    <FeatherShell eventId={eventId}>
      <PageHeader
        eyebrow="Feather"
        title="Feather Cost"
        description="Enter what each feather actually cost. This is compared with the money collected from players on Add Costing."
      />

      <form onSubmit={onSubmit} className="card mt-6 space-y-4 p-4 md:p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <Label htmlFor="feather-no">{copy.featherNumber}</Label>
            <Input
              id="feather-no"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              required
              value={featherNumber}
              onChange={(e) => setFeatherNumber(e.target.value)}
              placeholder="1"
            />
          </div>
          <div>
            <Label htmlFor="feather-cost">{copy.cost}</Label>
            <Input
              id="feather-cost"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="150"
            />
          </div>
          <div>
            <Label htmlFor="feather-unit">{copy.unit}</Label>
            <Select
              value={currency}
              onChange={(value) => setCurrency(value as FeatherCurrency)}
              options={UNITS}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : editingId ? 'Update cost' : 'Add cost'}
          </Button>
          {editingId && (
            <Button type="button" variant="secondary" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <h2 className="font-display mb-3 mt-8 text-lg font-bold">{copy.actualCost}</h2>
      <DataTable
        columns={columns}
        rows={costs.data ?? []}
        rowKey={(row) => row.id}
        loading={costs.isLoading || !token}
        emptyMessage="No feather costs yet. Add a feather number and what it cost."
      />

      {ready && currencies.map((unit) => (
        <CostSummary
          key={unit}
          currency={unit}
          costs={(costs.data ?? []).filter((cost) => cost.currency === unit)}
          sessions={(sessions.data ?? []).filter((session) => session.currency === unit)}
          showHeading={currencies.length > 1}
        />
      ))}
    </FeatherShell>
  );
}

function CostSummary({
  currency,
  costs,
  sessions,
  showHeading,
}: {
  currency: FeatherCurrency;
  costs: FeatherCost[];
  sessions: FeatherSession[];
  showHeading: boolean;
}) {
  const actual = money(costs.reduce((sum, cost) => sum + cost.amount, 0));
  const rows = [...sessions]
    .sort((a, b) => b.date.localeCompare(a.date) || a.featherNumber - b.featherNumber)
    .map((session) => ({ ...session, collected: collectedOf(session) }));
  const collected = money(rows.reduce((sum, row) => sum + row.collected, 0));
  const diff = money(collected - actual);
  const even = diff === 0;
  const gain = diff > 0;
  const copy = useBoardCopy();

  const columns: Column<(typeof rows)[number]>[] = [
    { id: 'date', header: copy.date, cell: (row) => formatDay(row.date) },
    {
      id: 'feather',
      header: copy.featherWord,
      align: 'right',
      cell: (row) => <span className="tabular-nums">{row.featherNumber}</span>,
    },
    {
      id: 'per',
      header: copy.perPerson,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{formatMoney(row.perPerson, row.currency)}</span>,
    },
    {
      id: 'count',
      header: copy.players,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{row.players.length}</span>,
    },
    {
      id: 'collected',
      header: copy.totalCost,
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className="tabular-nums font-semibold">{formatMoney(row.collected, row.currency)}</span>
      ),
    },
    {
      id: 'names',
      header: copy.namesWord,
      cell: (row) => <DayPlayers players={row.players} />,
    },
  ];

  return (
    <section className="mt-10">
      {showHeading && <h2 className="font-display mb-3 text-lg font-bold">{currency}</h2>}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label={copy.actualCost} value={formatMoney(actual, currency)} hint={featherCountLine(copy, costs.length)} />
        <StatCard label={copy.collected} value={formatMoney(collected, currency)} hint={copy.perTimesPlayers} />
        <StatCard
          label={even ? copy.gainLoss : gain ? copy.gain : copy.loss}
          value={
            <span className={gain ? 'text-[var(--color-ok)]' : even ? '' : 'text-[var(--color-danger)]'}>
              {even ? formatMoney(0, currency) : formatMoney(Math.abs(diff), currency)}
            </span>
          }
          hint={even ? copy.collectedMatches : gain ? copy.collectedMinusActual : copy.actualMinusCollected}
        />
      </div>

      <h3 className="font-display mb-3 mt-8 text-base font-bold">{copy.collected}</h3>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyMessage={copy.noCostingUnit}
      />
      {rows.length > 0 && (
        <p className="mt-3 text-sm text-[var(--color-muted)]">
          {copy.collectedTotal} <span className="font-semibold text-[var(--color-ink)]">{formatMoney(collected, currency)}</span>
          {' · '}
          {copy.actualCost} <span className="font-semibold text-[var(--color-ink)]">{formatMoney(actual, currency)}</span>
          {' · '}
          <span className={gain ? 'font-semibold text-[var(--color-ok)]' : even ? 'font-semibold' : 'font-semibold text-[var(--color-danger)]'}>
            {even ? copy.even : gain ? `${copy.gain} ${formatMoney(diff, currency)}` : `${copy.loss} ${formatMoney(Math.abs(diff), currency)}`}
          </span>
        </p>
      )}
    </section>
  );
}
