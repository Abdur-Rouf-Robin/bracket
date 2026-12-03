'use client';

import { FormEvent, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FeatherShell } from '@/components/feather/feather-shell';
import { Button } from '@/components/ui/button';
import { DataTable, type Column } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { StatCard } from '@/components/ui/stat-card';
import { Pencil, Trash2, Wallet } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  currenciesWithValue,
  formatDay,
  formatMoney,
  todayInputValue,
  type FeatherCurrency,
  type FeatherDeposit,
  type PlayerDetail,
} from '@/lib/feather';

const UNITS = [
  { value: 'BDT', label: 'BDT' },
  { value: 'USD', label: 'USD' },
];

export default function FeatherPlayerMoneyPage() {
  const params = useParams<{ eventId: string; playerId: string }>();
  const eventId = params.eventId;
  const playerId = params.playerId;
  const { token } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayInputValue);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<FeatherCurrency>('BDT');
  const [rename, setRename] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['feather', 'player', playerId],
    queryFn: () => api<PlayerDetail>(`/feather/players/${playerId}`, { token }),
    enabled: !!token && !!playerId,
  });

  function refresh() {
    void qc.invalidateQueries({ queryKey: ['feather'] });
  }

  function resetForm() {
    setEditingId(null);
    setDate(todayInputValue());
    setAmount('');
    setCurrency('BDT');
  }

  function openAdd() {
    resetForm();
    setOpen(true);
  }

  function openEdit(row: FeatherDeposit) {
    setEditingId(row.id);
    setDate(row.date);
    setAmount(String(row.amount));
    setCurrency(row.currency);
    setOpen(true);
  }

  const save = useMutation({
    mutationFn: () => {
      const body = JSON.stringify({
        date,
        amount: Number(amount),
        currency,
      });
      if (editingId) {
        return api(`/feather/deposits/${editingId}`, { method: 'PATCH', token, body });
      }
      return api(`/feather/players/${playerId}/deposits`, { method: 'POST', token, body });
    },
    onSuccess: () => {
      const wasEdit = Boolean(editingId);
      const keepDate = date;
      toast.success(wasEdit ? 'Entry updated' : 'Money added');
      resetForm();
      if (wasEdit) {
        setOpen(false);
      } else {
        setDate(keepDate);
        setOpen(true);
      }
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) =>
      api(`/feather/deposits/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Entry removed');
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const renamePlayer = useMutation({
    mutationFn: (name: string) =>
      api(`/feather/players/${playerId}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ name }),
      }),
    onSuccess: () => {
      toast.success('Name updated');
      setRename(null);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removePlayer = useMutation({
    mutationFn: () => api(`/feather/players/${playerId}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Player removed');
      router.push(`/feather/${eventId}/money`);
      refresh();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function onSave(e: FormEvent) {
    e.preventDefault();
    const value = Number(amount);
    if (!date || !Number.isFinite(value) || value <= 0) {
      toast.error('Enter a date and an amount greater than 0');
      return;
    }
    if (date > todayInputValue()) {
      toast.error('Date cannot be in the future');
      return;
    }
    save.mutate();
  }

  const totals = data?.totals ?? { BDT: 0, USD: 0 };
  const shown = currenciesWithValue(totals);
  const columns: Column<FeatherDeposit>[] = [
    {
      id: 'date',
      header: 'Date',
      cell: (row) => formatDay(row.date),
    },
    {
      id: 'amount',
      header: 'Amount',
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
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Edit"
            title="Edit"
            onClick={(e) => {
              e.stopPropagation();
              openEdit(row);
            }}
          >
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
            onClick={(e) => {
              e.stopPropagation();
              if (window.confirm(`Remove ${formatMoney(row.amount, row.currency)} on ${formatDay(row.date)}?`)) {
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
        eyebrow="Add Money"
        title={isLoading ? 'Player' : data?.name ?? 'Player'}
        description="Today is filled in when you add money. Change the date to record an earlier day. Only days with an amount are listed."
        crumbs={[
          { label: 'Events', href: '/feather' },
          { label: 'Add Money', href: `/feather/${eventId}/money` },
          { label: data?.name ?? 'Player' },
        ]}
        actions={
          <Button type="button" onClick={openAdd}>
            Add money
          </Button>
        }
      />

      {error && (
        <p className="mt-6 text-sm text-[var(--color-danger)]">
          {error instanceof Error ? error.message : 'Could not load this player'}
        </p>
      )}

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {shown.map((unit) => (
          <StatCard
            key={unit}
            label="Total money"
            value={formatMoney(totals[unit], unit)}
            icon={Wallet}
            tone="accent"
            loading={isLoading || !token}
          />
        ))}
      </div>

      {open && (
        <form onSubmit={onSave} className="card mt-6 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Label htmlFor="money-date">Date</Label>
            <Input
              id="money-date"
              type="date"
              value={date}
              max={todayInputValue()}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="money-amount">Amount</Label>
            <Input
              id="money-amount"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="30"
              required
            />
          </div>
          <div>
            <Label htmlFor="money-unit">Unit</Label>
            <Select
              value={currency}
              onChange={(value) => setCurrency(value as FeatherCurrency)}
              options={UNITS}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" disabled={save.isPending} className="flex-1">
              {save.isPending ? 'Saving…' : editingId ? 'Update' : 'Save'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                resetForm();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="mt-8">
        <h2 className="font-display mb-3 text-lg font-bold">Previous</h2>
        {!isLoading && data && data.deposits.length === 0 ? (
          <EmptyState
            compact
            title="No money recorded yet"
            description="Add money for today, or pick an earlier date."
            action={
              <Button type="button" onClick={openAdd}>
                Add money
              </Button>
            }
          />
        ) : (
          <DataTable
            columns={columns}
            rows={data?.deposits ?? []}
            rowKey={(row) => row.id}
            loading={isLoading || !token}
            emptyMessage="No money recorded yet."
          />
        )}
      </div>

      {data && (
        <div className="mt-10 grid gap-4 border-t border-[var(--color-line)] pt-6 md:grid-cols-2">
          <form
            className="space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              const next = (rename ?? data.name).trim();
              if (!next || next === data.name) return;
              renamePlayer.mutate(next);
            }}
          >
            <Label htmlFor="rename-player">Player name</Label>
            <div className="flex gap-2">
              <Input
                id="rename-player"
                value={rename ?? data.name}
                onChange={(e) => setRename(e.target.value)}
                maxLength={40}
              />
              <Button
                type="submit"
                variant="secondary"
                disabled={renamePlayer.isPending || (rename ?? data.name).trim() === data.name}
              >
                Rename
              </Button>
            </div>
          </form>
          <div className="md:text-right">
            <Button
              type="button"
              variant="danger"
              disabled={removePlayer.isPending}
              onClick={() => {
                if (window.confirm(`Remove ${data.name} and their money entries?`)) {
                  removePlayer.mutate();
                }
              }}
            >
              Remove player
            </Button>
          </div>
        </div>
      )}
    </FeatherShell>
  );
}
