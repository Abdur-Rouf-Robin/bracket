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
import { AppGrid } from '@/components/ui/app-grid';
import type { ICellRendererParams } from 'ag-grid-community';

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
              <AppGrid<DashboardRow>
                rows={rows}
                getRowId={(row) => row.id}
                columns={[
                  { headerName: copy.name, field: 'name', minWidth: 140, flex: 1, pinned: 'left' },
                  { headerName: copy.money, minWidth: 110, valueGetter: (p) => (p.data ? formatMoney(p.data.money[currency], currency) : '') },
                  { headerName: copy.share, minWidth: 110, valueGetter: (p) => (p.data ? formatMoney(p.data.costing[currency], currency) : '') },
                  {
                    headerName: copy.balance,
                    minWidth: 110,
                    cellRenderer: (params: ICellRendererParams<DashboardRow>) => {
                      if (!params.data) return null;
                      const balance = params.data.balance[currency];
                      return <span className={`font-semibold ${balanceClass(balance)}`}>{formatMoney(balance, currency)}</span>;
                    },
                  },
                ]}
              />
            )}
          </section>
        ))}
      </div>
    </LedgerShell>
  );
}

