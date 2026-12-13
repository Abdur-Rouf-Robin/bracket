'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { LedgerShell } from '@/components/ledger/ledger-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import { formatDay, formatMoney, todayInputValue, type FeatherCurrency } from '@/lib/feather';
import { asLedgerSport, type LedgerCost, type LedgerPlayer } from '@/lib/ledger';

export default function LedgerCostsPage() {
  const params = useParams<{ sport: string; eventId: string }>();
  const sport = asLedgerSport(params.sport);
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const qc = useQueryClient();
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(todayInputValue);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<FeatherCurrency>('BDT');
  const [selected, setSelected] = useState<string[]>([]);
  const [seeded, setSeeded] = useState(false);

  const players = useQuery({
    queryKey: ['ledger', sport, 'players', eventId],
    queryFn: () => api<LedgerPlayer[]>(`/costing/${sport}/events/${eventId}/players`, { token }),
    enabled: !!token && !!eventId,
  });
  const costs = useQuery({
    queryKey: ['ledger', sport, 'costs', eventId],
    queryFn: () => api<LedgerCost[]>(`/costing/${sport}/events/${eventId}/costs`, { token }),
    enabled: !!token && !!eventId,
  });

  useEffect(() => {
    if (seeded || !players.data) return;
    setSelected(players.data.map((player) => player.id));
    setSeeded(true);
  }, [players.data, seeded]);

  const add = useMutation({
    mutationFn: () =>
      api(`/costing/${sport}/events/${eventId}/costs`, {
        method: 'POST',
        token,
        body: JSON.stringify({ date, label: label.trim(), amount: Number(amount), currency, playerIds: selected }),
      }),
    onSuccess: () => {
      setLabel('');
      setAmount('');
      toast.success('Cost added');
      void qc.invalidateQueries({ queryKey: ['ledger', sport] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/costing/${sport}/costs/${id}`, { method: 'DELETE', token }),
    onSuccess: () => {
      toast.success('Cost removed');
      void qc.invalidateQueries({ queryKey: ['ledger', sport] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function toggle(id: string) {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (!label.trim() || !date || !Number.isFinite(value) || value <= 0) {
      toast.error('Enter a name, a date, and an amount greater than 0');
      return;
    }
    if (date > todayInputValue()) {
      toast.error('Date cannot be in the future');
      return;
    }
    if (selected.length === 0) {
      toast.error('Choose who shares this cost');
      return;
    }
    add.mutate();
  }

  const people = players.data ?? [];

  return (
    <LedgerShell sport={sport} eventId={eventId}>
      <h1 className="font-display text-2xl font-bold">{copy.addCost}</h1>
      <p className="mt-1 text-sm text-[var(--color-muted)]">{copy.splitHelp}</p>
      <form onSubmit={submit} className="mt-4 space-y-3 rounded-xl border border-[var(--color-line)] p-4">
        <div className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <div className="sm:col-span-2">
            <Label htmlFor="cost-label">{copy.cost}</Label>
            <Input
              id="cost-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={sport === 'football' ? copy.footballCost : copy.cricketCost}
              maxLength={80}
              className="mt-1"
            />
          </div>
          <div>
            <Label htmlFor="cost-date">{copy.date}</Label>
            <Input id="cost-date" type="date" value={date} max={todayInputValue()} onChange={(event) => setDate(event.target.value)} className="mt-1" />
          </div>
          <div className="flex items-end gap-2">
            <Input aria-label={copy.amount} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
            <Select
              value={currency}
              onChange={(value) => setCurrency(value as FeatherCurrency)}
              options={[
                { value: 'BDT', label: 'BDT' },
                { value: 'USD', label: 'USD' },
              ]}
            />
          </div>
        </div>
        {people.length === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">{copy.addPeopleOnMoney}</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {people.map((player) => (
              <li key={player.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.includes(player.id)}
                    onChange={() => toggle(player.id)}
                  />
                  {player.name}
                </label>
              </li>
            ))}
          </ul>
        )}
        <Button type="submit" disabled={add.isPending}>
          {copy.addCostBtn}
        </Button>
      </form>
      <ul className="mt-4 space-y-2">
        {(costs.data ?? []).map((cost) => (
          <li key={cost.id} className="flex items-center gap-2 rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">{cost.label}</span>
              {' · '}
              {formatDay(cost.date)}
              {' · '}
              {formatMoney(cost.amount, cost.currency)}
              <span className="block text-xs text-[var(--color-muted)]">
                {cost.players.map((player) => `${player.name} ${formatMoney(player.share, cost.currency)}`).join(' · ')}
              </span>
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-[var(--color-danger)]"
              aria-label={`Remove ${cost.label}`}
              onClick={() => remove.mutate(cost.id)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    </LedgerShell>
  );
}
