'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { FeatherShell } from '@/components/feather/feather-shell';
import { DataTable, type Column } from '@/components/ui/data-table';
import { PageHeader } from '@/components/ui/page-header';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatMoney,
  type DashboardRow,
  type FeatherCurrency,
  type FeatherDashboard,
} from '@/lib/feather';

function balanceClass(amount: number) {
  if (amount > 0) return 'text-[var(--color-ok)]';
  if (amount < 0) return 'text-[var(--color-danger)]';
  return '';
}

export default function FeatherDashboardPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { token } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['feather', 'dashboard', eventId],
    queryFn: () => api<FeatherDashboard>(`/feather/events/${eventId}/dashboard`, { token }),
    enabled: !!token && !!eventId,
  });

  const currencies = data?.currencies ?? ['BDT'];

  return (
    <FeatherShell eventId={eventId}>
      <PageHeader
        eyebrow="Feather"
        title="Dashboard"
        description="Money each player added, what the days cost, and the balance left."
      />
      {error && (
        <p className="mt-6 text-sm text-[var(--color-danger)]">
          {error instanceof Error ? error.message : 'Could not load the dashboard'}
        </p>
      )}
      <div className="mt-8 space-y-8">
        {currencies.map((currency) => (
          <CurrencyTable
            key={currency}
            currency={currency}
            showHeading={currencies.length > 1}
            rows={data?.rows ?? []}
            loading={isLoading || !token}
            eventId={eventId}
          />
        ))}
      </div>
    </FeatherShell>
  );
}

function CurrencyTable({
  currency,
  showHeading,
  rows,
  loading,
  eventId,
}: {
  currency: FeatherCurrency;
  showHeading: boolean;
  rows: DashboardRow[];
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
      cell: (row) => (
        <span className={`font-semibold tabular-nums ${balanceClass(row.balance[currency])}`}>
          {formatMoney(row.balance[currency], currency)}
        </span>
      ),
    },
  ];

  return (
    <section>
      {showHeading && (
        <h2 className="font-display mb-3 text-lg font-bold">{currency}</h2>
      )}
      <ul className="space-y-2 md:hidden">
        {loading
          ? <li className="text-sm text-[var(--color-muted)]">Loading…</li>
          : tableRows.length === 0
            ? <li className="text-sm text-[var(--color-muted)]">No players yet. Add one under Add Money.</li>
            : tableRows.map((row) => (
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
              ))}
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
    </section>
  );
}
