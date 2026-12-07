'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { DayPlayers, dayTotal } from '@/components/feather/day-players';
import { FeatherShell } from '@/components/feather/feather-shell';
import { DataTable, type Column } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatDay,
  formatMoney,
  type DashboardRow,
  type FeatherCost,
  type FeatherCurrency,
  type FeatherDashboard,
  type FeatherSession,
} from '@/lib/feather';

function money(value: number) {
  return Math.round(value * 100) / 100;
}

function balanceClass(amount: number) {
  if (amount > 0) return 'text-[var(--color-ok)]';
  if (amount < 0) return 'text-[var(--color-danger)]';
  return '';
}

export default function FeatherDashboardPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const dashboard = useQuery({
    queryKey: ['feather', 'dashboard', eventId],
    queryFn: () => api<FeatherDashboard>(`/feather/events/${eventId}/dashboard`, { token }),
    enabled: !!token && !!eventId,
  });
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

  const currencies = useMemo(() => {
    const found = new Set<FeatherCurrency>();
    for (const row of dashboard.data?.rows ?? []) {
      if (row.money.BDT || row.costing.BDT || row.balance.BDT) found.add('BDT');
      if (row.money.USD || row.costing.USD || row.balance.USD) found.add('USD');
    }
    for (const cost of costs.data ?? []) found.add(cost.currency);
    for (const session of sessions.data ?? []) found.add(session.currency);
    const list: FeatherCurrency[] = [];
    if (found.has('BDT') || found.size === 0) list.push('BDT');
    if (found.has('USD')) list.push('USD');
    return list;
  }, [dashboard.data, costs.data, sessions.data]);

  const loading = !token || dashboard.isLoading || costs.isLoading || sessions.isLoading;

  return (
    <FeatherShell eventId={eventId}>
      <PageHeader
        eyebrow="Feather"
        title="Dashboard"
        description="What each feather cost, what players paid, and the gain or loss. Each player’s money and balance is below."
      />
      {dashboard.error && (
        <p className="mt-6 text-sm text-[var(--color-danger)]">
          {dashboard.error instanceof Error ? dashboard.error.message : 'Could not load the dashboard'}
        </p>
      )}
      <div className="mt-6 space-y-10">
        {currencies.map((currency) => (
          <CurrencySection
            key={currency}
            currency={currency}
            showHeading={currencies.length > 1}
            rows={dashboard.data?.rows ?? []}
            costs={(costs.data ?? []).filter((cost) => cost.currency === currency)}
            sessions={(sessions.data ?? []).filter((session) => session.currency === currency)}
            loading={loading}
            eventId={eventId}
          />
        ))}
      </div>
    </FeatherShell>
  );
}

function CurrencySection({
  currency,
  showHeading,
  rows,
  costs,
  sessions,
  loading,
  eventId,
}: {
  currency: FeatherCurrency;
  showHeading: boolean;
  rows: DashboardRow[];
  costs: FeatherCost[];
  sessions: FeatherSession[];
  loading: boolean;
  eventId: string;
}) {
  const actual = money(costs.reduce((sum, cost) => sum + cost.amount, 0));
  const days = [...sessions].sort(
    (a, b) => b.date.localeCompare(a.date) || a.featherNumber - b.featherNumber,
  );
  const collected = money(days.reduce((sum, day) => sum + dayTotal(day.perPerson, day.players.length), 0));
  const diff = money(collected - actual);
  const even = diff === 0;
  const gain = diff > 0;

  return (
    <section>
      {showHeading && <h2 className="font-display mb-3 text-lg font-bold">{currency}</h2>}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          label="Actual cost"
          value={loading ? '…' : formatMoney(actual, currency)}
          hint={`${costs.length} feather${costs.length === 1 ? '' : 's'}`}
        />
        <StatCard
          label="Collected from players"
          value={loading ? '…' : formatMoney(collected, currency)}
          hint="Per person × players"
        />
        <StatCard
          label={even ? 'Gain / loss' : gain ? 'Gain' : 'Loss'}
          value={
            loading ? '…' : (
              <span className={gain ? 'text-[var(--color-ok)]' : even ? '' : 'text-[var(--color-danger)]'}>
                {even ? formatMoney(0, currency) : formatMoney(Math.abs(diff), currency)}
              </span>
            )
          }
          hint={even ? 'Collected matches the feather cost' : gain ? 'Collected minus actual cost' : 'Actual cost minus collected'}
        />
      </div>

      <h3 className="font-display mb-3 mt-8 text-base font-bold">Days</h3>
      <DayList days={days} currency={currency} loading={loading} />

      <h3 className="font-display mb-3 mt-8 text-base font-bold">Players</h3>
      <PlayerBalances rows={rows} currency={currency} loading={loading} eventId={eventId} />
    </section>
  );
}

function DayList({
  days,
  currency,
  loading,
}: {
  days: FeatherSession[];
  currency: FeatherCurrency;
  loading: boolean;
}) {
  const columns: Column<FeatherSession>[] = [
    { id: 'date', header: 'Date', className: 'whitespace-nowrap', cell: (row) => formatDay(row.date) },
    {
      id: 'feather',
      header: 'Feather',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{row.featherNumber}</span>,
    },
    {
      id: 'per',
      header: 'Per person',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className="tabular-nums font-semibold">{formatMoney(row.perPerson, row.currency)}</span>
      ),
    },
    {
      id: 'count',
      header: 'Players',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => <span className="tabular-nums">{row.players.length}</span>,
    },
    {
      id: 'total',
      header: 'Total cost',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className="tabular-nums font-semibold">
          {formatMoney(dayTotal(row.perPerson, row.players.length), row.currency)}
        </span>
      ),
    },
    { id: 'names', header: 'Names', cell: (row) => <DayPlayers players={row.players} /> },
  ];

  return (
    <>
      <ul className="space-y-2 md:hidden">
        {loading ? (
          <li className="text-sm text-[var(--color-muted)]">Loading…</li>
        ) : days.length === 0 ? (
          <li className="text-sm text-[var(--color-muted)]">No costing days yet.</li>
        ) : (
          days.map((day) => (
            <li key={day.id} className="card p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{formatDay(day.date)}</p>
                  <p className="text-xs text-[var(--color-muted)]">Feather {day.featherNumber}</p>
                </div>
                <DayPlayers players={day.players} />
              </div>
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-[var(--color-muted)]">Per person</dt>
                  <dd className="tabular-nums">{formatMoney(day.perPerson, currency)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-muted)]">Players</dt>
                  <dd className="tabular-nums">{day.players.length}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-muted)]">Total cost</dt>
                  <dd className="font-semibold tabular-nums">
                    {formatMoney(dayTotal(day.perPerson, day.players.length), currency)}
                  </dd>
                </div>
              </dl>
            </li>
          ))
        )}
      </ul>
      <div className="hidden md:block">
        <DataTable
          columns={columns}
          rows={days}
          rowKey={(row) => row.id}
          loading={loading}
          emptyMessage="No costing days yet."
        />
      </div>
    </>
  );
}

function PlayerBalances({
  rows,
  currency,
  loading,
  eventId,
}: {
  rows: DashboardRow[];
  currency: FeatherCurrency;
  loading: boolean;
  eventId: string;
}) {
  const total = rows.reduce(
    (sum, row) => ({
      money: sum.money + row.money[currency],
      costing: sum.costing + row.costing[currency],
      balance: sum.balance + row.balance[currency],
    }),
    { money: 0, costing: 0, balance: 0 },
  );
  const tableRows: Array<DashboardRow & { total?: boolean }> = [
    ...rows,
    ...(rows.length
      ? [
          {
            id: '__total',
            name: 'Total',
            money: { BDT: total.money, USD: total.money },
            costing: { BDT: total.costing, USD: total.costing },
            balance: { BDT: total.balance, USD: total.balance },
            total: true,
          },
        ]
      : []),
  ];

  const columns: Column<(typeof tableRows)[number]>[] = [
    {
      id: 'name',
      header: 'Player',
      cell: (row) =>
        row.total ? (
          <span className="font-semibold">Total</span>
        ) : (
          <Link href={`/feather/${eventId}/money/${row.id}`} className="font-semibold hover:text-[var(--color-accent)]">
            {row.name}
          </Link>
        ),
    },
    {
      id: 'money',
      header: 'Total money',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className={row.total ? 'font-semibold tabular-nums' : 'tabular-nums'}>
          {formatMoney(row.money[currency], currency)}
        </span>
      ),
    },
    {
      id: 'costing',
      header: 'Total costing',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className={row.total ? 'font-semibold tabular-nums' : 'tabular-nums'}>
          {formatMoney(row.costing[currency], currency)}
        </span>
      ),
    },
    {
      id: 'balance',
      header: 'Balance',
      align: 'right',
      className: 'whitespace-nowrap',
      cell: (row) => (
        <span className={`font-semibold tabular-nums ${balanceClass(row.balance[currency])}`}>
          {formatMoney(row.balance[currency], currency)}
        </span>
      ),
    },
  ];

  return (
    <>
      <ul className="space-y-2 md:hidden">
        {loading ? (
          <li className="text-sm text-[var(--color-muted)]">Loading…</li>
        ) : tableRows.length === 0 ? (
          <li className="text-sm text-[var(--color-muted)]">No players yet. Add one under Add Money.</li>
        ) : (
          tableRows.map((row) => (
            <li key={row.id} className="card p-3">
              {row.total ? (
                <p className="font-semibold">Total</p>
              ) : (
                <Link href={`/feather/${eventId}/money/${row.id}`} className="font-semibold hover:text-[var(--color-accent)]">
                  {row.name}
                </Link>
              )}
              <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-[var(--color-muted)]">Money</dt>
                  <dd className="tabular-nums">{formatMoney(row.money[currency], currency)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-muted)]">Costing</dt>
                  <dd className="tabular-nums">{formatMoney(row.costing[currency], currency)}</dd>
                </div>
                <div>
                  <dt className="text-[var(--color-muted)]">Balance</dt>
                  <dd className={`font-semibold tabular-nums ${balanceClass(row.balance[currency])}`}>
                    {formatMoney(row.balance[currency], currency)}
                  </dd>
                </div>
              </dl>
            </li>
          ))
        )}
      </ul>
      <div className="hidden md:block">
        <DataTable
          columns={columns}
          rows={tableRows}
          rowKey={(row) => row.id}
          loading={loading}
          emptyMessage="No players yet. Add one under Add Money."
        />
      </div>
    </>
  );
}
