'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BoardScores } from '@/components/board-scores';
import { LedgerShell } from '@/components/ledger/ledger-shell';
import { PageHeader } from '@/components/ui/page-header';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useBoardCopy } from '@/lib/board-copy';
import { formatMoney, type DashboardRow, type FeatherCurrency, type FeatherDashboard } from '@/lib/feather';
import { asLedgerSport } from '@/lib/ledger';
import { useCricketCopy } from '@/lib/cricket-copy';

function balanceClass(amount: number) {
  if (amount > 0) return 'text-[var(--color-ok)]';
  if (amount < 0) return 'text-[var(--color-danger)]';
  return '';
}

export default function LedgerDashboardPage() {
  const params = useParams<{ sport: string; eventId: string }>();
  const sport = asLedgerSport(params.sport);
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const sportName = useCricketCopy();
  const event = useQuery({
    queryKey: ['ledger', sport, 'event', eventId],
    queryFn: () => api<{ boardEventId: string | null }>(`/costing/${sport}/events/${eventId}`, { token }),
    enabled: !!token && !!eventId,
  });
  const dashboard = useQuery({
    queryKey: ['ledger', sport, 'dashboard', eventId],
    queryFn: () => api<FeatherDashboard>(`/costing/${sport}/events/${eventId}/dashboard`, { token }),
    enabled: !!token && !!eventId,
  });
  const currencies = (dashboard.data?.currencies ?? ['BDT']) as FeatherCurrency[];
  const rows = dashboard.data?.rows ?? [];

  return (
    <LedgerShell sport={sport} eventId={eventId}>
      <PageHeader
        eyebrow={sportName[sport]}
        title={copy.dashboard}
        description={copy.dashHelp}
      />
      <BoardScores sport={sport} boardEventId={event.data?.boardEventId} />
      {dashboard.isLoading && <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loading}</p>}
      {dashboard.error && (
        <p className="mt-4 text-sm text-[var(--color-danger)]">
          {dashboard.error instanceof Error ? dashboard.error.message : 'Could not load the dashboard'}
        </p>
      )}
      <div className="mt-6 space-y-8">
        {currencies.map((currency) => (
          <section key={currency}>
            {currencies.length > 1 && <h2 className="font-display mb-2 text-lg font-bold">{currency}</h2>}
            {rows.length === 0 ? (
              <p className="text-sm text-[var(--color-muted)]">{copy.addPeopleHint}</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--color-line)]">
                <table className="w-full min-w-[28rem] text-sm">
                  <thead>
                    <tr className="border-b border-[var(--color-line)] text-left text-xs text-[var(--color-muted)]">
                      <th className="px-3 py-2">{copy.name}</th>
                      <th className="px-2 py-2">{copy.money}</th>
                      <th className="px-2 py-2">{copy.share}</th>
                      <th className="px-2 py-2">{copy.balance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <BalanceRow key={row.id} row={row} currency={currency} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}
      </div>
    </LedgerShell>
  );
}

function BalanceRow({ row, currency }: { row: DashboardRow; currency: FeatherCurrency }) {
  const balance = row.balance[currency];
  return (
    <tr className="border-b border-[var(--color-line)]/60">
      <td className="px-3 py-2 font-semibold">{row.name}</td>
      <td className="px-2 py-2 font-mono">{formatMoney(row.money[currency], currency)}</td>
      <td className="px-2 py-2 font-mono">{formatMoney(row.costing[currency], currency)}</td>
      <td className={`px-2 py-2 font-mono font-semibold ${balanceClass(balance)}`}>
        {formatMoney(balance, currency)}
      </td>
    </tr>
  );
}
