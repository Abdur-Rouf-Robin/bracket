'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { LedgerShell } from '@/components/ledger/ledger-shell';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { paysLine, unmatchedLine, useBoardCopy } from '@/lib/board-copy';
import { formatMoney, type FeatherCurrency, type FeatherDashboard } from '@/lib/feather';
import { balanceSum, settle } from '@/lib/feather-settle';
import { asLedgerSport } from '@/lib/ledger';
import { useCricketCopy } from '@/lib/cricket-copy';

function downloadCsv(filename: string, lines: string[][]) {
  const csv = lines.map((line) => line.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function LedgerSettlePage() {
  const params = useParams<{ sport: string; eventId: string }>();
  const sport = asLedgerSport(params.sport);
  const eventId = params.eventId;
  const { token } = useAuth();
  const copy = useBoardCopy();
  const sportName = useCricketCopy();
  const dashboard = useQuery({
    queryKey: ['ledger', sport, 'dashboard', eventId],
    queryFn: () => api<FeatherDashboard>(`/costing/${sport}/events/${eventId}/dashboard`, { token }),
    enabled: !!token && !!eventId,
  });
  const currencies = (dashboard.data?.currencies ?? ['BDT']) as FeatherCurrency[];
  const rows = dashboard.data?.rows ?? [];
  const sheets = useMemo(
    () => currencies.map((currency) => ({ currency, transfers: settle(rows, currency), leftover: balanceSum(rows, currency) })),
    [currencies, rows],
  );

  function download() {
    const lines: string[][] = [['From', 'To', 'Amount', 'Currency']];
    for (const sheet of sheets) {
      for (const transfer of sheet.transfers) {
        lines.push([transfer.from, transfer.to, String(transfer.amount), transfer.currency]);
      }
    }
    downloadCsv(`${sport}-settlement.csv`, lines);
  }

  return (
    <LedgerShell sport={sport} eventId={eventId}>
      <PageHeader
        eyebrow={sportName[sport]}
        title={copy.settlement}
        description={copy.settleHelp}
        actions={
          <Button type="button" variant="outline" onClick={download} disabled={rows.length === 0}>
            {copy.download}
          </Button>
        }
      />
      {dashboard.isLoading && <p className="mt-4 text-sm text-[var(--color-muted)]">{copy.loading}</p>}
      {dashboard.error && (
        <p className="mt-4 text-sm text-[var(--color-danger)]">
          {dashboard.error instanceof Error ? dashboard.error.message : 'Could not load the settlement'}
        </p>
      )}
      <div className="mt-6 space-y-8">
        {sheets.map((sheet) => (
          <section key={sheet.currency}>
            <h2 className="font-display text-lg font-bold">{sheet.currency}</h2>
            {rows.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.addPeopleFirst}</p>
            ) : sheet.transfers.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-muted)]">{copy.everyoneSettled}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {sheet.transfers.map((transfer) => (
                  <li key={`${transfer.from}-${transfer.to}-${transfer.amount}`} className="rounded-lg border border-[var(--color-line)] px-3 py-2 text-sm">
                    {paysLine(copy, transfer.from, transfer.to, formatMoney(transfer.amount, transfer.currency))}
                  </li>
                ))}
              </ul>
            )}
            {rows.length > 0 && sheet.leftover !== 0 && (
              <p className="mt-2 text-xs text-[var(--color-muted)]">
                {unmatchedLine(copy, formatMoney(Math.abs(sheet.leftover), sheet.currency))}
              </p>
            )}
          </section>
        ))}
      </div>
    </LedgerShell>
  );
}
